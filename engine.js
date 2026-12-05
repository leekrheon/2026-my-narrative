/* 2026 My Narrative — 추천 엔진 (브라우저: window.NarrativeEngine / node: require("./engine.js"))
 * 입력: { story, ans, pad }  →  프로필(목표 정서 좌표·깊이·테마 가중치·사운드/시대 취향) → 곡 점수 → top-k 소프트맥스 추첨
 */
(function (root) {
const THEMES = ["agency", "communion", "redemption", "contamination", "explore", "rest"];
const LEX = {
  agency: ["도전","시작","선택","결심","해냈","성취","이직","창업","성장","배우","배웠","목표","이뤘","이루","독립","시도","런칭","합격","승진","만들었","해보","용기","주도"],
  communion: ["친구","가족","사랑","함께","연애","결혼","동료","팀","엄마","아빠","고마","만남","만났","사람","우정","연인","애인","동생","언니","오빠","형","누나","곁","같이"],
  redemption: ["덕분","결국","그래도","이겨","다시","회복","깨달","나아","버텼","견뎠","극복","괜찮아","좋아졌","일어","단단","감사"],
  contamination: ["잃","망했","끝났","무너","실패","상처","후회","이별","헤어","아팠","힘들","지쳤","번아웃","퇴사","포기","놓쳤"],
  explore: ["여행","새로운","처음","찾","고민","모르","궁금","질문","방황","탐색","이사","떠났","낯선"],
  rest: ["쉬었","쉼","휴식","느긋","조용","천천히","멈춤","멈췄","산책","평온","여유"],
  pos: ["행복","기뻤","기쁨","설렜","설렘","좋았","웃","즐거","신났","뿌듯","감사","사랑","따뜻","행운","편안"],
  neg: ["슬펐","슬픔","외로","화가","불안","우울","지쳤","힘들","괴로","눈물","울었","무서","걱정","답답","아팠"],
  hi: ["바빴","달렸","정신없","폭풍","미친","열정","뜨거","치열","전쟁","쉴 틈"],
  lo: ["쉬었","느긋","조용","천천히","멈","잔잔","평범","무기력","여유","심심"],
};
/* 사운드 취향 → MUSIC 차원 + 장르 친화도 */
const SOUND_GENRE = {
  M: { ballad: 1, jazz: 1, ost: .7, retro: .4, kindie: .4 },
  U: { kindie: 1, rock: .5, ballad: .5, retro: .6, pop: .3 },
  S: { jazz: 1, ost: .9, indie: .8, kindie: .5, ballad: .3 },
  I: { rock: 1, hiphop: .5, kpop: .4, indie: .4 },
  C: { kpop: 1, hiphop: 1, pop: .8, retro: .3 },
};
const MUSIC_NEAR = { M: ["U", "S"], U: ["M", "I"], S: ["M", "I"], I: ["U", "C"], C: ["I", "U"] };
const ERA = { now: [2020, 2100], y10: [2010, 2019], y00: [2000, 2009], y90: [1990, 1999], old: [0, 1989] };
const eraOf = y => y >= 2020 ? "now" : y >= 2010 ? "y10" : y >= 2000 ? "y00" : y >= 1990 ? "y90" : "old";
const ERA_ORDER = ["old", "y90", "y00", "y10", "now"];

/* 질문 (index.html 과 scripts/sim.js 가 공유) */
const QUESTIONS = [
  { id: "genre", sub: "올해를 한 장르로 요약한다면요", q: "올해를 한 편의 작품으로<br>만든다면, 장르는?", opts: [
    { k: "growth", t: "성장물", s: "넘어지면서도 레벨업한 해", fx: { agency: 2, redemption: 1 }, ve: [.15, .1] },
    { k: "romance", t: "로맨스·우정물", s: "결국 사람이 남은 해", fx: { communion: 2 }, ve: [.2, 0] },
    { k: "thriller", t: "스릴러", s: "매일이 반전이던 해", fx: { agency: 1, contamination: 1 }, ve: [-.1, .3] },
    { k: "slice", t: "일상물", s: "잔잔하게 흘러간 해", fx: { rest: 2 }, ve: [.05, -.25] },
    { k: "road", t: "로드무비", s: "새로운 나를 찾아다닌 해", fx: { explore: 2 }, ve: [.1, .1] },
    { k: "disaster", t: "재난물", s: "솔직히 좀 무너졌던 해", fx: { contamination: 2 }, ve: [-.3, .15] },
  ]},
  { id: "force", sub: "가장 크게 작용한 하나만요", q: "이 이야기를<br>끌고 간 힘은?", opts: [
    { k: "me", t: "내 선택과 결심", s: "주인공이 직접 움직였다", fx: { agency: 2 } },
    { k: "people", t: "곁에 있던 사람들", s: "조연들이 다 했다", fx: { communion: 2 } },
    { k: "chance", t: "우연과 타이밍", s: "운명 같은 사건들", fx: { explore: 1, communion: 1 } },
    { k: "endure", t: "그냥 버티는 힘", s: "하루하루를 견딘 것", fx: { redemption: 1, rest: 1 } },
  ]},
  { id: "ending", sub: "12월의 지금을 기준으로요", q: "2026 시즌의 엔딩은<br>어떤 모양인가요?", opts: [
    { k: "happy", t: "해피엔딩", s: "잘 마무리됐다", fx: { redemption: 1, agency: 1 }, ve: [.2, 0] },
    { k: "turn", t: "고생 끝에 반전", s: "힘들었지만 결국 나아졌다", fx: { redemption: 3 }, ve: [.15, .05] },
    { k: "open", t: "열린 결말", s: "아직 진행 중이다", fx: { explore: 2 }, ve: [0, 0] },
    { k: "cliff", t: "다음 화에 계속", s: "해결 못 한 일이 남았다", fx: { contamination: 2 }, ve: [-.15, .1] },
  ]},
];
const QUESTIONS_AFTER = [
  { id: "need", sub: "지금 듣고 싶은 방향을 알려주세요", q: "엔딩 크레딧에 흐를 곡,<br>어떤 역할이면 좋을까요?", opts: [
    { k: "stay", t: "그대로 안아주기", s: "위로받고 싶어요" },
    { k: "lift", t: "한 걸음 끌어올리기", s: "기운을 얻고 싶어요" },
    { k: "deep", t: "깊이 잠겨 정리하기", s: "생각에 빠지고 싶어요" },
    { k: "fire", t: "다음 시즌 오프닝처럼", s: "심장이 뛰고 싶어요" },
  ]},
  { id: "sound", sub: "평소 플레이리스트를 떠올려보세요", q: "평소 끌리는<br>사운드 결은?", opts: [
    { k: "M", t: "잔잔하고 따뜻한", s: "어쿠스틱 · 발라드 · 재즈" },
    { k: "U", t: "담백하고 솔직한", s: "포크 · 인디 · 밴드" },
    { k: "S", t: "섬세하고 몽환적인", s: "클래식 · OST · 아트팝" },
    { k: "I", t: "강렬하고 뜨거운", s: "록 · 얼터너티브" },
    { k: "C", t: "트렌디하고 리드미컬한", s: "K-팝 · R&B · 힙합" },
  ]},
  { id: "era", chips: true, sub: "그 시절 노래 중에서 골라드릴게요", q: "귀에 가장 익숙한<br>노래의 시절은?", opts: [
    { k: "now", t: "요즘 노래", s: "2020년대" },
    { k: "y10", t: "2010년대", s: "스트리밍이 시작되던 때" },
    { k: "y00", t: "2000년대", s: "MP3와 미니홈피 시절" },
    { k: "y90", t: "90년대", s: "카세트와 CD 시절" },
    { k: "old", t: "그 이전 명곡", s: "LP와 라디오 시절" },
    { k: "any", t: "상관없어요", s: "좋으면 다 좋아요" },
  ]},
];
const clamp = x => Math.max(0, Math.min(1, x));
function countHits(text, words) { let n = 0; words.forEach(w => { let i = 0; while ((i = text.indexOf(w, i)) !== -1) { n++; i += w.length; } }); return n; }

/* questions: [{id, opts:[{k, fx, ve}]}] — 주관식 서사 + 선택지 → 프로필 */
function profile(input, questions) {
  const txt = String(input.story || "").replace(/\s+/g, " "), ans = input.ans || {};
  const th = {}, hits = {};
  THEMES.forEach(k => { hits[k] = countHits(txt, LEX[k]); th[k] = hits[k] * 1.2; });
  let dv = 0, de = 0;
  (questions || []).forEach(Q => { const o = Q.opts.find(x => x.k === ans[Q.id]); if (!o) return;
    Object.entries(o.fx || {}).forEach(([k, v]) => th[k] += v * 1.5); if (o.ve) { dv += o.ve[0]; de += o.ve[1]; } });
  const pos = countHits(txt, LEX.pos), neg = countHits(txt, LEX.neg), hi = countHits(txt, LEX.hi), lo = countHits(txt, LEX.lo);
  const tv = (pos + neg) ? pos / (pos + neg) : .5, te = (hi + lo) ? hi / (hi + lo) : .5;
  const pd = input.pad || { v: .5, e: .5 };
  const v = clamp(pd.v * .6 + tv * .25 + (.5 + dv) * .15), e = clamp(pd.e * .6 + te * .25 + (.5 + de) * .15);
  const sorted = Object.entries(th).sort((a, b) => b[1] - a[1]);
  const total = Object.values(th).reduce((a, b) => a + b, 0) || 1;
  const w = {}; THEMES.forEach(k => w[k] = th[k] / total);
  const need = ans.need, tgt = { v, e };
  if (need === "lift") { tgt.v = clamp(v + .25); tgt.e = clamp(e + .1); }
  if (need === "fire") { tgt.v = clamp(v + .2); tgt.e = clamp(e + .35); }
  if (need === "deep") { tgt.e = clamp(e - .1); }
  if (need === "stay") { tgt.v = clamp(v * .9 + .05); }
  // 깊이: 역할 + 글의 길이/상처·탐색 비중
  const len = txt.replace(/\s/g, "").length;
  const depth = clamp((need === "deep" ? .85 : need === "stay" ? .7 : need === "fire" ? .4 : .5)
    + (w.contamination + w.explore - w.agency * .5) * .25 + (len > 200 ? .05 : 0));
  return { type: sorted[0][0], sorted, th, w, total, hits, v, e, tgt, depth, sound: ans.sound, era: ans.era || "any", len };
}

/* 곡 하나 점수 + 기여 요소(설명용) */
function scoreSong(s, P) {
  const parts = {};
  parts.mood = -Math.hypot(s.v - P.tgt.v, s.e - P.tgt.e) * 3;
  parts.depth = -Math.abs(s.d - P.depth) * .8;
  // 테마: 곡의 1·2순위 테마 × 사용자의 테마 비중
  parts.theme = s.t.reduce((a, t, i) => a + (P.w[t] || 0) * (i ? .9 : 1.5), 0)
    + (s.t[0] === P.type ? .25 : s.t.includes(P.type) ? .12 : 0);
  // 사운드: MUSIC 차원 일치/이웃 + 장르 친화도
  const sg = SOUND_GENRE[P.sound] || {};
  parts.sound = P.sound ? (s.m === P.sound ? .55 : (MUSIC_NEAR[P.sound] || []).includes(s.m) ? .18 : 0) + (sg[s.g] || 0) * .45 : 0;
  // 시대
  if (P.era && P.era !== "any") { const di = Math.abs(ERA_ORDER.indexOf(eraOf(s.y)) - ERA_ORDER.indexOf(P.era)); parts.era = di === 0 ? .6 : di === 1 ? .2 : -.15 * di; }
  else parts.era = 0;
  const sc = Object.values(parts).reduce((a, b) => a + b, 0);
  return { s, sc, parts };
}

/* opts: { rng, recent:[title], recentArtists:[artist], k, temp, deterministic } */
function recommend(P, songs, opts) {
  opts = opts || {};
  const rng = opts.rng || Math.random, k = opts.k || 8, temp = opts.temp || .3;
  const recent = new Set((opts.recent || []).map(norm)), recentA = new Set((opts.recentArtists || []).map(norm));
  let scored = songs.map(s => scoreSong(s, P));
  scored.forEach(x => { if (recent.has(norm(x.s.title))) x.sc -= 1.2; else if (recentA.has(norm(x.s.artist))) x.sc -= .35; });
  scored.sort((a, b) => b.sc - a.sc);
  if (opts.deterministic) return { pick: scored[0], top: scored.slice(0, k) };
  // top-k 에서 같은 아티스트는 한 번만
  const top = [], seen = new Set();
  for (const x of scored) { const a = norm(x.s.artist); if (seen.has(a)) continue; seen.add(a); top.push(x); if (top.length >= k) break; }
  const mx = top[0].sc, ws = top.map(x => Math.exp((x.sc - mx) / temp)), sum = ws.reduce((a, b) => a + b, 0);
  let r = rng() * sum, pick = top[top.length - 1];
  for (let i = 0; i < top.length; i++) { r -= ws[i]; if (r <= 0) { pick = top[i]; break; } }
  return { pick, top };
}
const ALIAS = { "방탄소년단": "bts", "블랙핑크": "blackpink", "아이브": "ive", "뉴진스": "newjeans", "에스파": "aespa", "세븐틴": "seventeen", "데이식스": "day6", "악뮤": "akmu", "악동뮤지션": "akmu", "지코": "zico", "크러쉬": "crush", "로제": "rosé" };
const norm = s => { const k = String(s || "").toLowerCase().replace(/\s+/g, ""); return ALIAS[k] || k; };

const THEME_LABEL = { agency: "주체성", communion: "연결", redemption: "구원", contamination: "상처", explore: "탐색", rest: "쉼" };
const SONG_THEME_PHRASE = { agency: "스스로 길을 내는", communion: "곁의 사람을 떠올리게 하는", redemption: "끝내 다시 일어서는",
  contamination: "아직 아픈 마음을 그대로 두는", explore: "답 없는 질문을 품은", rest: "숨을 고르게 해주는" };
const ERA_NAME = { now: "요즘", y10: "2010년대", y00: "2000년대", y90: "90년대", old: "그 시절" };

/* 매칭 이유를 실제 기여도 순으로 문장화 */
function explain(pick, P, ctx) {
  const s = pick.s, p = pick.parts, nick = ctx.nick || "당신", typeName = ctx.typeName || "", moodName = ctx.moodName || "";
  const bits = [];
  const shared = s.t.filter(t => (P.w[t] || 0) >= .12).sort((a, b) => P.w[b] - P.w[a]);
  const reasons = [
    { k: "theme", sc: p.theme, txt: shared.length ? `'${THEME_LABEL[shared[0]]}'이 짙은 ${typeName}에 ${SONG_THEME_PHRASE[shared[0]]} 곡을 맞췄어요` : null },
    { k: "mood", sc: p.mood + 1.2, txt: { stay: `지금 ${moodName} 마음과 거의 같은 온도의 곡이에요`, lift: `${moodName} 지금에서 한 뼘 더 밝은 쪽에 놓인 곡이에요`,
      deep: `${moodName} 마음 그대로 더 깊이 잠길 수 있는 곡이에요`, fire: `${moodName} 지금에서 심장을 끌어올릴 템포의 곡이에요` }[ctx.need] || `${moodName} 지금의 마음 좌표와 가까운 곡이에요` },
    { k: "sound", sc: p.sound, txt: p.sound > .4 ? `평소 끌린다던 ${ctx.soundName || ""} 사운드 결 그대로예요` : null },
    { k: "era", sc: p.era, txt: p.era >= .6 ? `${ERA_NAME[eraOf(s.y)]} 노래가 편하다고 해서 ${s.y}년의 곡으로 골랐어요` : null },
    { k: "depth", sc: p.depth + .5, txt: s.d >= .75 && P.depth >= .65 ? "가사와 결이 깊어 오래 곱씹게 되는 곡이에요" : null },
  ].filter(r => r.txt).sort((a, b) => b.sc - a.sc);
  reasons.slice(0, 2).forEach(r => bits.push(r.txt));
  return `${nick}님께. ` + bits.join(". ") + ".";
}

const Engine = { QUESTIONS, QUESTIONS_AFTER, ALL_QUESTIONS: QUESTIONS.concat(QUESTIONS_AFTER), THEMES, LEX, profile, scoreSong, recommend, explain, eraOf, countHits };
if (typeof module !== "undefined" && module.exports) module.exports = Engine;
if (root) root.NarrativeEngine = Engine;
})(typeof window !== "undefined" ? window : null);
