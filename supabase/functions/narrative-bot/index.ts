// 앤드류(@narrativemailbot)를 태그해서 묶기 규칙을 바꾸고 상태를 물어보는 Slack 봇
//   Slack 앱 Event Subscriptions → Request URL: https://edapgkcxrdgilunzachw.supabase.co/functions/v1/narrative-bot (이벤트: app_mention)
//   비밀값: SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const TEAM = new Set(["U09H2UBHZF1", "U0CMX2ACCAE", "U0CMY0UULNN", "U0CMZCYNZ6G"]);   // #narrative 사람들만
const DEF = { force_sec: 600, cap: 3, alert_sec: 900 };
const min = (s: number) => Math.round(s / 6) / 10;

async function verify(req: Request, raw: string) {
  const secret = Deno.env.get("SLACK_SIGNING_SECRET"); if (!secret) return false;
  const ts = req.headers.get("x-slack-request-timestamp") || "", sig = req.headers.get("x-slack-signature") || "";
  if (!ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`v0:${ts}:${raw}`)));
  const hex = "v0=" + [...mac].map(b => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== sig.length) return false;
  let d = 0; for (let i = 0; i < hex.length; i++) d |= hex.charCodeAt(i) ^ sig.charCodeAt(i); return d === 0;
}
async function say(channel: string, thread_ts: string, text: string) {
  await fetch("https://slack.com/api/chat.postMessage", { method: "POST", headers: { Authorization: `Bearer ${Deno.env.get("SLACK_BOT_TOKEN")}`, "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ channel, thread_ts, text }) }).catch(e => console.error("say", e));
}
async function state() {
  const [{ data: q }, { data: r }, { data: h }] = await Promise.all([db.rpc("narrative_queue_state"), db.from("narrative_rules").select("*").eq("id", 1).single(), db.rpc("narrative_health")]);
  const s = q?.[0] || { groups: 0, people: 0, wait_sec: 0 }, bad = (h || []).filter((x: any) => x.bad);
  return `*지금 상태*\n• 대기 ${s.groups}곡 · ${s.people}명, 지금 신청하면 약 ${min(s.wait_sec)}분 뒤 재생\n` +
    `• 묶기: 남은 시간 ${min(r.force_sec)}분 넘으면 무조건 묶기, 한 곡 최대 ${r.cap}명 (밀릴 땐 +1)\n• 밀림 알림: ${min(r.alert_sec)}분 넘으면\n` +
    (bad.length ? `• 문제: ${bad.map((x: any) => x.msg.replace(/^:\w+: /, "").replace(/\*/g, "")).join(" / ")}` : "• 문제: 없음");
}
const HELP = "이렇게 말해 주세요\n• `상태` 지금 대기열과 규칙\n• `더 강하게` / `더 약하게` 묶는 기준을 앞당기기 / 늦추기\n• `5분부터 묶어` 남은 시간 5분 넘으면 무조건 묶기 (`항상 묶어` = 0분)\n• `최대 4명` 한 곡 최대 인원\n• `알림 20분` 대기열 밀림 알림 기준\n• `원래대로` 기본값(10분 · 3명 · 알림 15분)\n• `보고 멈춰` / `보고 다시 시작` 5분 현황 보고";

async function handle(ev: any) {
  const text = String(ev.text || "").replace(/<@[A-Z0-9]+>/g, "").trim(), ch = ev.channel, ts = ev.thread_ts || ev.ts;
  if (!TEAM.has(ev.user)) return say(ch, ts, "이 설정은 내러티브 팀만 바꿀 수 있어요.");
  const { data: cur } = await db.from("narrative_rules").select("*").eq("id", 1).single();
  let p: Record<string, number> | null = null, note = "";
  const n = (re: RegExp) => { const m = text.match(re); return m ? Number(m[1]) : null; };
  if (/보고/.test(text) && /멈|그만|중지|꺼|stop/i.test(text) || /보고/.test(text) && /다시|시작|켜/.test(text)) {   // 5분 현황 보고
    const on = !/멈|그만|중지|꺼|stop/i.test(text);
    await db.from("narrative_rules").update({ report_on: on, ...(on ? { report_from: new Date().toISOString() } : {}) }).eq("id", 1);
    return say(ch, ts, on ? ":white_check_mark: 5분 현황 보고를 다시 시작해요." : ":white_check_mark: 5분 현황 보고를 멈췄어요. 다시 하려면 `보고 다시 시작`이라고 말해 주세요. 문제 알림은 계속 와요.");
  }
  if (/원래|초기|기본/.test(text)) { p = { ...DEF }; note = "기본값으로 되돌렸어요."; }
  else if (/항상|무조건\s*다|전부\s*묶/.test(text)) { p = { force_sec: 0 }; note = "이제 취향과 상관없이 항상 묶어요."; }
  else if (/강하|많이\s*묶|빡세|타이트/.test(text)) { const f = Math.max(0, Math.round(cur.force_sec * (/훨씬|확|많이/.test(text) ? .4 : .6))); p = { force_sec: f }; note = `더 일찍 묶어요. 남은 시간 ${min(cur.force_sec)}분 → ${min(f)}분부터 무조건 묶기.`; }
  else if (/약하|느슨|덜\s*묶|풀어/.test(text)) { const f = Math.min(3600, Math.round(Math.max(cur.force_sec, 120) * 1.5)); p = { force_sec: f }; note = `덜 묶어요. 남은 시간 ${min(cur.force_sec)}분 → ${min(f)}분부터 무조건 묶기.`; }
  else {
    const cap = n(/최대\s*(\d+)\s*명/) ?? n(/(\d+)\s*명/), al = n(/알림\D{0,6}(\d+)\s*분/), f = /알림/.test(text) ? null : n(/(\d+)\s*분/);
    if (cap !== null || al !== null || f !== null) {
      p = {}; const s: string[] = [];
      if (f !== null) { p.force_sec = f * 60; s.push(`남은 시간 ${f}분 넘으면 무조건 묶기`); }
      if (cap !== null) { p.cap = cap; s.push(`한 곡 최대 ${Math.min(6, Math.max(2, cap))}명`); }
      if (al !== null) { p.alert_sec = al * 60; s.push(`대기 ${al}분 넘으면 알림`); }
      note = s.join(", ") + "(으)로 바꿨어요.";
    }
  }
  if (p) {
    const { error } = await db.rpc("narrative_rules_set", { p_force_sec: p.force_sec ?? null, p_cap: p.cap ?? null, p_alert_sec: p.alert_sec ?? null, p_by: ev.user });
    if (error) return say(ch, ts, "바꾸지 못했어요: " + error.message);
    return say(ch, ts, `:white_check_mark: ${note} 다음 신청부터 바로 적용돼요.\n\n` + await state());
  }
  if (/상태|어때|현황|몇/.test(text)) return say(ch, ts, await state());
  return say(ch, ts, HELP + "\n\n" + await state());
}

/* 앤드류의 기존 Apps Script 가 대기열·묶기 관련 태그만 이쪽으로 넘겨줌.
   서명이 없으니: 팀원 + #narrative 채널 + 5분 안의 이벤트 + Slack 에 그 메시지가 실제로 있는지(getPermalink) 확인 + 같은 이벤트 한 번만 */
const CHANNEL = "C0CMQCNSF8D", seen = new Set<string>();
async function realMessage(ev: any) {
  if (!TEAM.has(ev?.user) || ev?.channel !== CHANNEL || !ev?.ts || Math.abs(Date.now() / 1000 - Number(ev.ts)) > 300) return false;
  const r = await fetch(`https://slack.com/api/chat.getPermalink?channel=${CHANNEL}&message_ts=${encodeURIComponent(ev.ts)}`, { headers: { Authorization: `Bearer ${Deno.env.get("SLACK_BOT_TOKEN")}` } }).then(r => r.json()).catch(() => null);
  return !!r?.ok;
}
Deno.serve(async (req) => {
  const raw = await req.text(); let b: any; try { b = JSON.parse(raw); } catch { return new Response("bad", { status: 400 }); }
  if (b.forwarded === true) {
    const ev = b.event, id = String(b.event_id || ev?.ts);
    if (ev?.type !== "app_mention" || seen.has(id) || !await realMessage(ev)) return new Response("ignored", { status: 403 });
    seen.add(id); const p = handle(ev).catch(e => console.error("bot", e));
    try { (globalThis as any).EdgeRuntime.waitUntil(p); } catch { await p; }
    return new Response("ok");
  }
  if (b.type === "url_verification") return new Response(JSON.stringify({ challenge: b.challenge }), { headers: { "Content-Type": "application/json" } });
  if (!await verify(req, raw)) return new Response("forbidden", { status: 401 });
  if (req.headers.get("x-slack-retry-num")) return new Response("ok");   // 재전송은 무시 (이미 처리 중)
  const ev = b.event;
  if (b.type === "event_callback" && ev?.type === "app_mention" && !ev.bot_id) {
    const p = handle(ev).catch(e => console.error("bot", e));
    try { (globalThis as any).EdgeRuntime.waitUntil(p); } catch { await p; }
  }
  return new Response("ok");
});
