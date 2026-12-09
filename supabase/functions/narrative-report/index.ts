// 2026 My Narrative — AI 연말 리포트
// POST { nick, type, keywords[], emotions[], prologue, storyline, next, mood, story, future, place, first, thanks,
//        insta, photo(dataURL), song:{title,artist}, with[], saju(요약 텍스트) }
// → { headline, chapters:[{title, body}], next:{title, body}, words:[3], closing }
//
// Secrets: OPENROUTER_API_KEY (필수), APIFY_TOKEN (선택), OPENROUTER_MODEL (선택)
// 인스타 수집은 실패해도 조용히 넘어가요. 요청 내용·사진·수집 결과는 저장하지 않아요.

const MODEL = Deno.env.get("OPENROUTER_MODEL") || "anthropic/claude-sonnet-5.5";
const ALLOWED = ["https://www.imby.team", "https://imby.team", "http://localhost:5517"];

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.includes(origin) ? origin : ALLOWED[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const clip = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").replace(/["“”]/g, "'").trim().slice(0, n);
// 모델이 문자열 안에 큰따옴표를 그대로 쓴 경우를 고쳐서 다시 읽어요
const repair = (t: string) => t.replace(/:\s*"([\s\S]*?)"(\s*[,}\]])/g, (_m, inner, end) => ': "' + inner.replace(/(?<!\\)"/g, '\\"') + '"' + end);
const parseJSON = (txt: string) => { const m = txt.match(/\{[\s\S]*\}/); const raw = m ? m[0] : txt; try { return JSON.parse(raw); } catch { return JSON.parse(repair(raw)); } };
// 태그 줄 형식 → 리포트 객체 (JSON 이 섞여 와도 처리)
function parseReport(txt: string) {
  if (/^\s*\{/.test(txt)) { try { return parseJSON(txt); } catch { /* 태그 형식으로 계속 */ } }
  const out: any = { chapters: [] };
  const pair = (v: string) => { const [t, ...b] = v.split("||"); return { title: t.trim(), body: b.join("||").trim() }; };
  for (const raw of txt.split(/\n+/)) {
    const m = raw.trim().match(/^\[(HEADLINE|CH|NATURE|NEXT|WORDS|CLOSING)\]\s*(.*)$/);
    if (!m) { const last = out.chapters[out.chapters.length - 1]; if (last && raw.trim() && !out.nature) last.body += " " + raw.trim(); continue; }
    const [, tag, v] = m;
    if (tag === "HEADLINE") out.headline = v.trim();
    else if (tag === "CH") out.chapters.push(pair(v));
    else if (tag === "NATURE") out.nature = pair(v);
    else if (tag === "NEXT") out.next = pair(v);
    else if (tag === "WORDS") out.words = v.split(/[\/,·]/).map((w) => w.trim()).filter(Boolean).slice(0, 3);
    else if (tag === "CLOSING") out.closing = v.trim();
  }
  return out;
}
const list = (v: unknown, n = 5) => (Array.isArray(v) ? v : []).map((x) => clip(x, 30)).filter(Boolean).slice(0, n);

type Post = { caption: string; date: string; place: string; image?: string };

async function instaPosts(handle: string): Promise<Post[]> {
  const token = Deno.env.get("APIFY_TOKEN");
  if (!token || !/^[a-zA-Z0-9._]{1,30}$/.test(handle)) return [];
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 62_000);
  try {
    // 실행이 시간 초과로 끝나도 그때까지 모인 게시물은 데이터셋에 남아 있어서, 실행 → 데이터셋 조회 두 단계로 가져와요
    const tk = encodeURIComponent(token);
    const run = await fetch(`https://api.apify.com/v2/acts/apify~instagram-scraper/runs?token=${tk}&timeout=50&memory=1024&waitForFinish=55`, {
      method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ directUrls: [`https://www.instagram.com/${handle}/`], resultsType: "posts", resultsLimit: 12, onlyPostsNewerThan: "2026-01-01", addParentData: false }),
    });
    if (!run.ok) return [];
    const ds = (await run.json())?.data?.defaultDatasetId;
    if (!ds) return [];
    const res = await fetch(`https://api.apify.com/v2/datasets/${ds}/items?token=${tk}&clean=1&limit=12`, { signal: ctl.signal });
    if (!res.ok) return [];
    const items = await res.json();
    if (!Array.isArray(items)) return [];
    return items
      .filter((p) => p && !p.error && (p.caption || p.displayUrl))
      .map((p) => ({ caption: clip(p.caption, 280), date: clip(p.timestamp, 10), place: clip(p.locationName, 40), image: typeof p.displayUrl === "string" ? p.displayUrl : undefined }))
      .slice(0, 12);
  } catch (_) {
    return [];
  } finally {
    clearTimeout(t);
  }
}

const SYSTEM = `당신은 한 사람의 한 해를 듣고, 그 사람만을 위한 연말 리포트를 쓰는 작가예요.
행사 "2026 My Narrative"에서 참가자가 남긴 답변, 직접 쓴 글, 사진, (있다면) 인스타그램 공개 게시물, 그리고 태어난 날로 계산한 타고난 기질 정보를 받아요.

# 글의 뼈대: 서사 심리학
- McAdams의 서사 정체성 이론을 따라, 한 해를 '장면(scene)'들로 읽고 그 장면을 잇는 테마를 찾아요.
  주체성(agency)·연결(communion)·구원 서사(redemption: 힘든 장면이 좋은 결말로 이어짐)·오염 서사(contamination)·탐색·쉼.
- 구원 서사는 웰빙과 가장 강하게 연결된다고 알려져 있어요. 힘들었던 장면이 있으면 억지로 포장하지 말고, 그 장면이 남긴 의미를 찾아 주세요.
- 마음 좌표(정서가·각성도)는 Russell의 정서 원형모형이에요. 숫자를 그대로 쓰지 말고 감정의 온도로 표현해요.

# 결: 타고난 기질과 해의 흐름 (명리 해석 원칙을 정확히 따를 것)
받은 정보(연·월·일·시주, 일간, 오행 분포, 일간의 힘, 2026 병오년·2027 정미년의 십신)를 고전 명리 원칙대로 읽어요.
- 해석의 중심은 일간이에요. 일간의 오행과 음양으로 기질의 바탕을 그려요.
  甲 곧게 뻗는 큰 나무 / 乙 굽어도 꺾이지 않는 풀과 덩굴 / 丙 모두를 비추는 한낮의 해 / 丁 어둠 속 촛불과 등불 / 戊 넓고 묵직한 산 /
  己 무엇이든 길러내는 밭 / 庚 단단한 원석과 쇠 / 辛 다듬어진 보석 / 壬 멀리 흐르는 큰 강과 바다 / 癸 스며드는 비와 이슬
- 오행이 몰려 있으면 그 기운이 강점이자 과열 지점이고, 없는 오행은 바깥(사람·환경·습관)에서 채워 오는 기운으로 읽어요.
- 일간이 강한 편이면 기운을 쓰고 표현하고 나눌 때 풀리고, 약한 편이면 배움·사람·쉼으로 힘을 받을 때 풀린다고 봐요.
- 해의 흐름은 세운 십신으로 읽어요.
  비견: 자립, 나와 닮은 동료 / 겁재: 경쟁과 나눔, 함께 뛰는 사람 / 식신: 꾸준한 표현, 만드는 즐거움, 여유 / 상관: 틀을 깨는 표현, 변화 욕구 /
  편재: 넓어지는 활동과 기회, 움직임 / 정재: 차곡차곡 쌓이는 성과, 관리 / 편관: 압박과 시험, 그만큼의 도약 / 정관: 인정, 자리, 책임 /
  편인: 직관, 전환, 혼자만의 공부 / 정인: 배움, 돌봄과 지원을 받는 시기
- 일지 충(沖)이 있으면 '익숙한 자리가 흔들리며 새 자리로 옮겨 가는 움직임'으로 읽어요.
- 이 해석은 단정하지 말고 '~한 결을 가진', '~하기 쉬운 해'처럼 경향으로만 써요. 실제 답변과 어긋나면 실제 답변을 우선해요.

# 반드시 지킬 것
- '사주', '팔자', '운세', '명리', '역학', '점', '십신', '세운', '일간' 같은 용어나 한자 간지를 글에 쓰지 마세요. 해석은 자연스러운 이미지와 문장으로만 녹여요.
- '재미로', '참고로만', '과학적으로' 같은 말이나 면책 문구를 쓰지 마세요.
- 건강·사고·죽음·금전 액수·이별/결혼 여부를 예언하지 마세요. 불안을 주는 표현 금지.
- 받은 정보에 없는 사실(사건, 사람, 장소)을 지어내지 마세요. 인스타 게시물은 실제 캡션·장소·날짜에 있는 장면만 언급해요.
  게시물이 없으면 인스타그램 이야기를 아예 꺼내지 마세요. 정보를 '수집했다', '분석했다'는 말도 쓰지 마세요.
- 누구에게나 맞는 말(바넘 문장)을 피하고, 이 사람의 단어와 장면을 구체적으로 다시 불러 주세요.
- 해요체, 따뜻하지만 담백하게. 감탄사·이모지·과한 수식 금지.
- 글 안에서 인용할 때는 작은따옴표(' ')만 쓰세요.

# 출력 형식 (아래 태그 줄만, 다른 말 없이. 각 항목은 한 줄로, 줄바꿈 없이)
[HEADLINE] 이 사람의 2026을 한 줄로 (20자 안팎)
[CH] 1장 제목 (12자 안팎) || 2~4문장
[CH] 2장 제목 || 2~4문장
[CH] 3장 제목 || 2~4문장
[NATURE] 타고난 결을 이미지로 (12자 안팎) || 타고난 기질을 올해 장면과 엮어 2~3문장
[NEXT] 2027을 향한 제목 (14자 안팎) || 내년의 흐름과 이 사람이 적은 바람을 엮어 2~3문장
[WORDS] 단어1 / 단어2 / 단어3
[CLOSING] OST와 함께 건네는 마지막 한 문장
1장은 한 해의 시작과 흐름, 2장은 가장 선명한 장면(직접 쓴 글·사진·게시물·처음 해본 일·머문 곳), 3장은 곁의 사람과 마음의 변화(고마운 사람·감정·함께 들은 사람)를 다뤄요.`;

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const H = { ...cors(origin), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return new Response("{}", { status: 405, headers: H });
  if (origin && !ALLOWED.includes(origin)) return new Response("{}", { status: 403, headers: H });
  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) return new Response(JSON.stringify({ error: "not_configured" }), { status: 503, headers: H });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return new Response("{}", { status: 400, headers: H }); }

  const handle = clip(b.insta, 30).replace(/^@/, "");
  const posts = handle ? await instaPosts(handle) : [];

  const facts = [
    `닉네임: ${clip(b.nick, 20)}`,
    `서사 유형: ${clip(b.type, 20)}`,
    `올해를 시작할 때: ${clip(b.prologue, 60)}`,
    `올해의 흐름: ${clip(b.storyline, 60)}`,
    `키워드: ${list(b.keywords).join(", ")}`,
    `자주 찾아온 감정: ${list(b.emotions).join(", ")}`,
    `지금 마음: ${clip(b.mood, 40)}`,
    `가장 자주 머문 곳: ${clip(b.place, 40)}`,
    `올해 처음 해본 일: ${clip(b.first, 50)}`,
    `가장 고마웠던 사람: ${clip(b.thanks, 40)}`,
    `새해에 쓰고 싶은 이야기: ${clip(b.next, 60)}`,
    `1년 뒤 바라는 모습: ${clip(b.future, 60)}`,
    `직접 쓴 올해 이야기: ${clip(b.story, 600)}`,
    `올해의 OST: ${clip((b.song as any)?.title, 60)} — ${clip((b.song as any)?.artist, 60)}`,
    list(b.with, 2).length ? `비슷한 한 해를 보내 같은 곡을 함께 들은 사람: ${list(b.with, 2).join(", ")}` : "",
    clip(b.saju, 600) ? `타고난 기질 정보:\n${clip(String(b.saju).replace(/\n/g, " / "), 600)}` : "타고난 기질 정보: 없음",
    posts.length ? `인스타그램 공개 게시물 (2026년, 최신순):\n` + posts.map((p) => `- ${p.date}${p.place ? ` @${p.place}` : ""}: ${p.caption || "(사진만)"}`).join("\n") : "",
  ].filter((l) => l && !/: $/.test(l)).join("\n");

  const content: unknown[] = [{ type: "text", text: facts }];
  const photo = typeof b.photo === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(b.photo) && b.photo.length < 1_800_000 ? b.photo : null;
  if (photo) content.push({ type: "text", text: "참가자가 고른 '올해를 담은 사진':" }, { type: "image_url", image_url: { url: photo } });
  const imgs = posts.map((p) => p.image).filter(Boolean).slice(0, 4) as string[];
  if (imgs.length) { content.push({ type: "text", text: "인스타그램 게시물 사진 일부:" }); imgs.forEach((u) => content.push({ type: "image_url", image_url: { url: u } })); }

  const call = async (withImages: boolean) => {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://www.imby.team", "X-Title": "2026 My Narrative" },
      body: JSON.stringify({
        model: MODEL, max_tokens: 2000, temperature: .8,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: withImages ? content : [content[0]] }],
      }),
    });
    if (!res.ok) throw new Error("openrouter " + res.status + " " + (await res.text()).slice(0, 200));
    const j = await res.json();
    const txt: string = j.choices?.[0]?.message?.content || "";
    const out = parseReport(txt);
    if (!out.chapters?.length) console.warn("unparsed", txt.slice(0, 300));
    return out;
  };
  try {
    let out, last;
    for (const withImages of [true, false]) {   // JSON 깨짐·이미지 URL 만료 대비
      try { out = await call(withImages); if (out && Array.isArray(out.chapters) && out.chapters.length) break; out = null; }
      catch (e) { last = e; console.warn("retry", withImages, String(e).slice(0, 200)); }
    }
    if (!out) throw last || new Error("empty");
    return new Response(JSON.stringify({ ...out, usedFeed: posts.length > 0 }), { headers: H });
  } catch (e) {
    console.error(String(e));
    return new Response(JSON.stringify({ error: "failed" }), { status: 502, headers: H });
  }
});
