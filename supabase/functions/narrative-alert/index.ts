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

async function slack(kind: string, title?: unknown, detail?: unknown) {
  const token = Deno.env.get("SLACK_BOT_TOKEN"); if (!token) return "no_token";
  const text = [TEXT[kind], title ? `곡: ${esc(title)}` : "", detail ? `상황: ${esc(detail, 300)}` : ""].filter(Boolean).join("\n");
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
  if (b?.check === true) {
    const { data, error } = await db.rpc("narrative_watch_due"); if (error) { console.error(error); return out({ error: "db" }, 500); }
    if (!data?.length) return out({ ok: true, sent: false });
    const bad = await slack("offline", data[0].title);
    if (bad) { console.error("slack", bad); await db.rpc("narrative_watch_undo"); return out({ error: bad }, 502); }   // 다음 차례에 다시 시도
    return out({ ok: true, sent: true });
  }
  if (!Object.hasOwn(TEXT, String(b?.kind))) return out({ error: "bad_kind" }, 400);
  const { data: ok, error } = await db.rpc("narrative_alert_ok", { p_key: String(b.key ?? ""), p_kind: String(b.kind) });
  if (error) return out({ error: /forbidden/.test(error.message) ? "forbidden" : "db" }, /forbidden/.test(error.message) ? 403 : 500);
  if (!ok) return out({ ok: true, sent: false });
  const bad = await slack(b.kind, b.title, b.detail);
  if (bad) { console.error("slack", bad); await db.rpc("narrative_alert_undo", { p_kind: b.kind }); return out({ error: bad }, 502); }
  return out({ ok: true, sent: true });
});
