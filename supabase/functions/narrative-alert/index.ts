// 화면(/screen)에 문제가 생기면 앤드류 봇(@narrativemailbot)이 Slack DM 으로 알려줘요.
//   { key, kind, title, detail } : 재생 노트북이 보냄. 화면 키가 맞을 때만
//   { check: true }              : 10초마다 DB 예약 작업이 부름. 재생 노트북 소식이 30초 넘게 끊겼을 때만 보냄
// 필요한 비밀값: SLACK_BOT_TOKEN (앤드류 봇의 xoxb- 토큰, chat:write 권한)
import { createClient } from "npm:@supabase/supabase-js@2";
const ALLOWED = ["https://www.imby.team", "https://imby.team"];
const TO = Deno.env.get("SLACK_ALERT_TO") || "U09H2UBHZF1";
const TEXT: Record<string, string> = {
  silent: ":rotating_light: *소리가 멈췄어요*",
  login: ":rotating_light: *Spotify 로그인이 풀려 재생이 멈췄어요* 화면에서 다시 로그인해 주세요.",
  account: ":rotating_light: *Spotify 계정이나 플레이어에 문제가 생겼어요*",
  start: ":rotating_light: *재생을 시작하지 못했어요*",
  queue: ":warning: *다음 곡을 불러오지 못했어요*",
  skipped: ":warning: *곡을 틀지 못하고 넘어갔어요*",
  back: ":white_check_mark: *다시 정상 재생 중이에요*",
  offline: ":rotating_light: *재생 노트북과 연결이 끊겼어요* 노트북 전원, 인터넷, 화면 탭이 열려 있는지 확인해 주세요.",
};
const esc = (s: unknown, n = 160) => String(s ?? "").slice(0, n).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const BOT = "U0CQX8QD481";
const slack = (kind: string, title?: unknown, detail?: unknown) =>
  post([TEXT[kind], title ? `곡: ${esc(title)}` : "", detail ? `상황: ${esc(detail, 300)}` : ""].filter(Boolean).join("\n"));
async function post(text: string) {
  const token = Deno.env.get("SLACK_BOT_TOKEN"); if (!token) return "no_token";
  try {
    const r = await fetch("https://slack.com/api/chat.postMessage", { method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ channel: TO, text }) });
    const j = await r.json(); return j.ok ? "" : String(j.error);
  } catch (e) { return String(e); }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const h = { "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  let b; try { b = await req.json(); } catch { return out({ error: "bad_request" }, 400); }
  if (b?.report === true) {   // 5분마다 짧은 현황 (AI 안 씀). 누가 주소로 반복 호출해도 시간당 15번까지만
    if ((await db.rpc("narrative_allow", { p_kind: "slack5", p_max: 15 })).data === false) return out({ ok: true, sent: false });
    const [{ data: q }, { data: w }, { data: h }, { data: now }, { count: n5 }] = await Promise.all([
      db.rpc("narrative_queue_state"), db.from("narrative_watch").select("*").eq("id", 1).single(), db.rpc("narrative_health"),
      db.from("narrative_queue").select("song_title,artist").eq("status", "playing").limit(1),
      db.from("narrative_queue").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 300000).toISOString())]);
    const s = q?.[0] || { groups: 0, people: 0, wait_sec: 0 }, bad = (h || []).filter((x: any) => x.bad);
    const live = w?.on_air && w?.beat_at && Date.now() - Date.parse(w.beat_at) < 30000;
    const song = now?.[0] ? `${now[0].song_title} - ${now[0].artist}` : w?.title || "";
    const text = `${bad.length || !live ? ":large_yellow_circle:" : ":large_green_circle:"} *5분 현황* ` +
      `${live ? "재생 중" : "재생 노트북 신호 없음"}${song ? ` · ${esc(song)}` : ""}\n` +
      `대기 ${s.groups}곡 · ${s.people}명 (약 ${Math.round(s.wait_sec / 60)}분) · 최근 5분 신청 ${n5 ?? 0}건` +
      (bad.length ? `\n문제: ${bad.map((x: any) => x.msg.replace(/^:\w+: /, "").replace(/\*/g, "")).join(" / ")}` : " · 문제 없음");
    const bad2 = await post(text); return out(bad2 ? { error: bad2 } : { ok: true });
  }
  if (b?.check === true) {   // 10초마다: 재생 노트북 끊김 + 대기열 밀림 + 사이트 전체 상태
    const sent: string[] = [];
    const { data, error } = await db.rpc("narrative_watch_due"); if (error) console.error(error);
    if (data?.length) { const bad = await slack("offline", data[0].title); if (bad) await db.rpc("narrative_watch_undo"); else sent.push("offline"); }
    const { data: qa } = await db.rpc("narrative_queue_alarm_take");
    for (const a of qa || []) {
      const min = (x: number) => Math.round(x / 60);
      const text = a.level === "over"
        ? `:warning: *대기열이 밀리고 있어요* 지금 신청하면 약 ${min(a.wait_sec)}분 뒤에 나와요 (대기 ${a.groups}곡 · ${a.people}명)\n지금 규칙: 남은 시간 ${min(a.force_sec)}분 넘으면 무조건 묶기, 한 곡 최대 ${a.cap}명\n더 묶으려면 <@${BOT}> 더 강하게 라고 말해 주세요`
        : `:white_check_mark: *대기열이 다시 여유로워졌어요* 약 ${min(a.wait_sec)}분 (대기 ${a.groups}곡)`;
      const bad = await post(text); if (bad) await db.rpc("narrative_queue_alarm_undo", { p_level: a.level }); else sent.push("queue");
    }
    const { data: hs } = await db.rpc("narrative_health_take");
    for (const h of hs || []) {
      const bad = await post(h.bad ? h.msg : `:white_check_mark: *해결됐어요* ${String(h.msg).replace(/^:\w+: /, "").replace(/\*/g, "")}`);
      if (bad) await db.rpc("narrative_health_undo", { p_code: h.code }); else sent.push(h.code);
    }
    return out({ ok: true, sent });
  }
  if (!Object.hasOwn(TEXT, String(b?.kind))) return out({ error: "bad_kind" }, 400);
  const { data: ok, error } = await db.rpc("narrative_alert_ok", { p_key: String(b.key ?? ""), p_kind: String(b.kind) });
  if (error) return out({ error: /forbidden/.test(error.message) ? "forbidden" : "db" }, /forbidden/.test(error.message) ? 403 : 500);
  if (!ok) return out({ ok: true, sent: false });
  const bad = await slack(b.kind, b.title, b.detail);
  if (bad) { console.error("slack", bad); await db.rpc("narrative_alert_undo", { p_kind: b.kind }); return out({ error: bad }, 502); }
  return out({ ok: true, sent: true });
});
