// API 사용량 알림: 거의 다 씀(80%), 갑자기 늘어남, 다 씀. 앤드류 봇이 Slack DM 으로 보내요.
// DB 예약 작업 narrative-usage 가 보낼 것이 있을 때만 불러요. 누가 직접 불러도 보낼 것이 없으면 아무 일도 하지 않아요.
// 필요한 비밀값: SLACK_BOT_TOKEN (narrative-alert 와 같은 앤드류 봇)
import { createClient } from "npm:@supabase/supabase-js@2";
const TO = Deno.env.get("SLACK_ALERT_TO") || "U09H2UBHZF1";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const NAME: Record<string, string> = { apify: "인스타그램 읽기(Apify)", openrouter: "AI 리포트(OpenRouter)" };
const FIX: Record<string, string> = { apify: "<https://console.apify.com/billing|Apify 요금제 올리기>", openrouter: "<https://openrouter.ai/settings/credits|OpenRouter 충전하거나 키 한도 올리기>" };
const NOW: Record<string, string> = { apify: "지금은 인스타 없이 같은 분량의 리포트가 나가고 있어요.", openrouter: "지금은 예비 경로로 쓰고, 그것도 안 되면 미리 준비한 글이 나가요." };
const HEAD: Record<string, (n: string) => string> = {
  test: (n) => `:wave: *시험 알림이에요.* ${n}`,
  surge: (n) => `:chart_with_upwards_trend: *${n} 사용량이 갑자기 늘었어요*`,
  warn: (n) => `:warning: *${n} 사용량이 80%를 넘었어요*`,
  out: (n) => `:rotating_light: *${n} 사용량을 다 썼어요*`,
};
const usd = (v: unknown) => "$" + Number(v || 0).toFixed(2);

Deno.serve(async () => {
  const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  const token = Deno.env.get("SLACK_BOT_TOKEN"); if (!token) return out({ error: "no_token" }, 503);
  const { data, error } = await db.rpc("narrative_quota_claim"); if (error) { console.error(error); return out({ error: "db" }, 500); }
  let sent = 0;
  for (const r of data || []) {
    const text = [HEAD[r.level]?.(NAME[r.what]), `쓴 금액 ${usd(r.used)} / 한도 ${usd(r.max)} (남은 금액 ${usd(Math.max(0, r.max - r.used))})`, r.level === "out" ? NOW[r.what] : "", r.level === "test" ? "거의 다 썼을 때, 갑자기 늘었을 때, 다 썼을 때 이렇게 보내 드려요." : `할 일: ${FIX[r.what]}`].filter(Boolean).join("\n");
    let bad = "";
    try {
      const x = await fetch("https://slack.com/api/chat.postMessage", { method: "POST", signal: AbortSignal.timeout(8000), headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ channel: TO, text, unfurl_links: false }) });
      const j = await x.json(); if (!j.ok) bad = String(j.error);
    } catch (e) { bad = String(e).slice(0, 80); }
    if (bad) { console.error("slack", bad); await db.rpc("narrative_quota_undo", { p_what: r.what, p_level: r.level }); } else sent++;
  }
  return out({ ok: true, sent });
});
