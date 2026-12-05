/* 2026 My Narrative — 추천 엔진 (브라우저: window.NarrativeEngine / node: require("./engine.js"))
 * 입력: { story, ans, pad }  →  프로필(목표 정서 좌표·깊이·테마 가중치·크레딧 곡의 역할) → 곡 점수 → top-k 소프트맥스 추첨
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
/* 질문 (index.html 과 scripts/sim.js 가 공유) — 취향이 아니라 '올해를 돌아보는' 질문.
 * 각 선택지 → fx: 서사 테마 가중치, ve: [정서가 Δ, 각성도 Δ], d: 깊이 Δ  */
const QUESTIONS = [
  { id: "scene", sub: "가장 먼저 떠오르는 장면 하나만요", q: "올해를 한 장면으로<br>남긴다면요?", opts: [
    { k: "made", t: "무언가를 해낸 순간", fx: { agency: 2, redemption: .5 }, ve: [.2, .2], d: -.05 },
    { k: "with", t: "소중한 사람과 보낸 시간", fx: { communion: 2.5 }, ve: [.2, 0] },
    { k: "away", t: "낯선 곳에서 보낸 하루", fx: { explore: 2.5 }, ve: [.1, .1] },
    { k: "quiet", t: "혼자 조용히 쉬던 저녁", fx: { rest: 2.5 }, ve: [.05, -.25] },
    { k: "rise", t: "무너졌다 다시 일어선 날", fx: { redemption: 2.5, contamination: .5 }, ve: [0, .1], d: .05 },
    { k: "tears", t: "혼자 울었던 밤", fx: { contamination: 2.5 }, ve: [-.3, -.05], d: .1 },
  ]},
  { id: "people", sub: "한 사람이 떠오르면 그쪽으로요", q: "올해 가장 고마운<br>사람은 누구였나요?", opts: [
    { k: "family", t: "늘 그 자리의 가족", fx: { communion: 2, rest: .5 }, ve: [.1, -.1] },
    { k: "friend", t: "곁을 지켜준 친구나 연인", fx: { communion: 2.5 }, ve: [.15, .1] },
    { k: "team", t: "같이 달린 동료", fx: { communion: 1, agency: 1.5 }, ve: [.1, .15] },
    { k: "me", t: "끝까지 버틴 나 자신", fx: { agency: 1, redemption: 1.5 }, ve: [.05, .05] },
    { k: "gone", t: "이제는 곁에 없는 누군가", fx: { contamination: 2, communion: 1 }, ve: [-.25, -.1], d: .1 },
  ]},
  { id: "loss", sub: "없었다면 없다고 해도 괜찮아요", q: "올해 떠나보낸 것이<br>있나요?", opts: [
    { k: "bond", t: "사람, 혹은 관계", fx: { contamination: 2.5 }, ve: [-.25, -.05], d: .1 },
    { k: "place", t: "익숙했던 자리나 일", fx: { contamination: 1, explore: 1.5 }, ve: [-.05, .05] },
    { k: "dream", t: "오래 품었던 꿈이나 계획", fx: { contamination: 1.5, redemption: 1 }, ve: [-.15, 0], d: .05 },
    { k: "oldme", t: "예전의 나", fx: { redemption: 1.5, agency: 1, explore: .5 }, ve: [.1, .1] },
    { k: "none", t: "딱히 없어요", fx: { rest: 1, agency: .5 }, ve: [.15, 0], d: -.05 },
  ]},
  { id: "proud", sub: "작아도 괜찮아요", q: "올해의 나,<br>가장 자랑스러운 건요?", opts: [
    { k: "start", t: "새로운 걸 시작한 용기", fx: { agency: 2, explore: 1 }, ve: [.2, .2] },
    { k: "endure", t: "끝까지 버텨낸 것", fx: { redemption: 2.5 }, ve: [.1, .05] },
    { k: "care", t: "누군가의 곁을 지킨 것", fx: { communion: 2.5 }, ve: [.1, -.05] },
    { k: "self", t: "나를 돌보는 법을 배운 것", fx: { rest: 2, redemption: 1 }, ve: [.1, -.15] },
    { k: "unsure", t: "아직 잘 모르겠어요", fx: { explore: 1.5, contamination: 1 }, ve: [-.1, -.05], d: .1 },
  ]},
];
const QUESTIONS_AFTER = [
  { id: "feel", sub: "지금 말고, 한 해 전체를 떠올리면요", q: "올해를 감정 하나로<br>말한다면요?", opts: [
    { k: "full", t: "벅찼어요", n: "벅참", fx: { agency: 1, redemption: 1 }, ve: [.3, .3], d: -.1 },
    { k: "warm", t: "따뜻했어요", n: "따뜻함", fx: { communion: 1.5, rest: .5 }, ve: [.3, -.1] },
    { k: "flutter", t: "설렜어요", n: "설렘", fx: { explore: 1.5, communion: .5 }, ve: [.25, .2], d: -.1 },
    { k: "regret", t: "아쉬웠어요", n: "아쉬움", fx: { contamination: 1, explore: 1 }, ve: [-.15, -.05], d: .05 },
    { k: "tired", t: "지쳤어요", n: "지침", fx: { rest: 1.5, contamination: 1 }, ve: [-.2, -.25], d: .05 },
    { k: "ache", t: "먹먹했어요", n: "먹먹함", fx: { contamination: 2 }, ve: [-.3, -.05], d: .15 },
  ]},
  { id: "letgo", sub: "새해로는 가져가지 않을 것", q: "여기 두고 가고 싶은<br>마음이 있다면요?", opts: [
    { k: "worry", t: "불안과 걱정", fx: { redemption: 1, rest: 1 }, ve: [.05, -.1] },
    { k: "regret", t: "미련과 후회", fx: { redemption: 1.5, contamination: 1 }, ve: [-.05, 0], d: .05 },
    { k: "compare", t: "남과 비교하던 마음", fx: { agency: 1.5, rest: .5 }, ve: [.1, .05] },
    { k: "rush", t: "조급함", fx: { rest: 2 }, ve: [.05, -.2] },
    { k: "sorry", t: "미안한 마음", fx: { communion: 1.5, redemption: 1 }, ve: [-.05, -.05], d: .1 },
  ]},
  { id: "need", sub: "지금의 나에게 필요한 쪽으로요", q: "엔딩 크레딧에 흐를 곡,<br>어떤 역할이면 좋을까요?", opts: [
    { k: "stay", t: "그대로 안아주는 곡" },
    { k: "lift", t: "한 걸음 끌어올려 주는 곡" },
    { k: "deep", t: "깊이 잠겨 정리하게 하는 곡" },
    { k: "fire", t: "다음 시즌 오프닝 같은 곡" },
  ]},
];
const ALL_QUESTIONS = QUESTIONS.concat(QUESTIONS_AFTER);
/* 곡의 역할(need) ↔ 어울리는 곡 테마 */
const NEED_THEME = { stay: { communion: .35, redemption: .25, rest: .25, contamination: .15 }, lift: { redemption: .4, agency: .3, communion: .1 },
  deep: { contamination: .35, explore: .3, rest: .1 }, fire: { agency: .45, redemption: .2, explore: .1 } };
const clamp = x => Math.max(0, Math.min(1, x));
function countHits(text, words) { let n = 0; words.forEach(w => { let i = 0; while ((i = text.indexOf(w, i)) !== -1) { n++; i += w.length; } }); return n; }

/* questions: [{id, opts:[{k, fx, ve, d}]}] — 주관식 서사 + 회고 문항 → 프로필 */
function profile(input, questions) {
  const txt = String(input.story || "").replace(/\s+/g, " "), ans = input.ans || {};
  const th = {}, hits = {};
  THEMES.forEach(k => { hits[k] = countHits(txt, LEX[k]); th[k] = hits[k] * 1.2; });
  let dv = 0, de = 0, dd = 0, nq = 0;
  (questions || ALL_QUESTIONS).forEach(Q => { const o = Q.opts.find(x => x.k === ans[Q.id]); if (!o) return;
    Object.entries(o.fx || {}).forEach(([k, v]) => th[k] += v * 1.2);
    if (o.ve) { dv += o.ve[0]; de += o.ve[1]; nq++; } dd += o.d || 0; });
  if (nq) { dv /= Math.sqrt(nq); de /= Math.sqrt(nq); }   // 여러 문항이 같은 방향이면 더 강하게, 하지만 폭주하지 않게
  const pos = countHits(txt, LEX.pos), neg = countHits(txt, LEX.neg), hi = countHits(txt, LEX.hi), lo = countHits(txt, LEX.lo);
  const tv = (pos + neg) ? pos / (pos + neg) : .5, te = (hi + lo) ? hi / (hi + lo) : .5;
  const pd = input.pad || { v: .5, e: .5 };
  const v = clamp(pd.v * .6 + tv * .15 + (.5 + dv) * .25), e = clamp(pd.e * .6 + te * .15 + (.5 + de) * .25);
  const sorted = Object.entries(th).sort((a, b) => b[1] - a[1]);
  const total = Object.values(th).reduce((a, b) => a + b, 0) || 1;
  const w = {}; THEMES.forEach(k => w[k] = th[k] / total);
  const need = ans.need, tgt = { v, e };
  if (need === "lift") { tgt.v = clamp(v + .25); tgt.e = clamp(e + .1); }
  if (need === "fire") { tgt.v = clamp(v + .2); tgt.e = clamp(e + .35); }
  if (need === "deep") { tgt.e = clamp(e - .1); }
  if (need === "stay") { tgt.v = clamp(v * .9 + .05); tgt.e = clamp(e * .85); }
  // 깊이: 역할 + 회고 답(상실·먹먹함은 깊게) + 글의 길이/상처·탐색 비중
  const len = txt.replace(/\s/g, "").length;
  const depth = clamp((need === "deep" ? .85 : need === "stay" ? .7 : need === "fire" ? .25 : need === "lift" ? .4 : .5) + dd
    + (w.contamination + w.explore - w.agency * .5) * .25 + (len > 200 ? .05 : 0));
  return { type: sorted[0][0], sorted, th, w, total, hits, v, e, tgt, depth, need, ans, len };
}

/* 곡 하나 점수 + 기여 요소(설명용) — 취향(장르·시대) 신호 없음 */
function scoreSong(s, P) {
  const parts = {};
  parts.mood = -Math.hypot(s.v - P.tgt.v, s.e - P.tgt.e) * 3;
  parts.depth = -Math.abs(s.d - P.depth) * .8;
  // 테마: 곡의 1·2순위 테마 × 사용자의 테마 비중
  parts.theme = s.t.reduce((a, t, i) => a + (P.w[t] || 0) * (i ? .9 : s.t.length === 1 ? 2 : 1.5), 0)
    + (s.t[0] === P.type ? .25 : s.t.includes(P.type) ? .12 : 0);
  // 역할: 크레딧 곡에 바란 역할과 곡 테마의 궁합
  const nt = NEED_THEME[P.need] || {};
  parts.role = s.t.reduce((a, t, i) => a + (nt[t] || 0) * (i ? .6 : 1), 0);
  const sc = Object.values(parts).reduce((a, b) => a + b, 0);
  return { s, sc, parts };
}

/* opts: { rng, recent:[title], recentArtists:[artist], k, temp, deterministic } */
function recommend(P, songs, opts) {
  opts = opts || {};
  const rng = opts.rng || Math.random, k = opts.k || 10, temp = opts.temp || .35, noise = opts.noise != null ? opts.noise : .3;
  const recent = new Set((opts.recent || []).map(norm)), recentA = new Set((opts.recentArtists || []).map(norm));
  let scored = songs.map(s => scoreSong(s, P));
  // 아주 작은 흔들림: 비슷한 점수대의 곡들이 돌아가며 뽑히도록 (결정 모드에선 없음)
  if (!opts.deterministic && noise) scored.forEach(x => x.sc += (rng() - .5) * noise);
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
const NEED_PHRASE = { stay: "지금 마음과 거의 같은 온도로 안아주는", lift: "지금에서 한 뼘 더 밝은 쪽으로 데려가는",
  deep: "그 마음 그대로 더 깊이 잠길 수 있는", fire: "다음 시즌의 첫 장면처럼 심장을 끌어올리는" };

/* 매칭 이유: 회고 답 중 곡 테마와 가장 닿는 것을 인용 + 마음 좌표/역할 */
function explain(pick, P, ctx) {
  const s = pick.s, p = pick.parts, nick = ctx.nick || "당신", ans = P.ans || ctx.ans || {};
  const qs = ctx.questions || ALL_QUESTIONS;
  let best = null;
  qs.forEach(Q => { const o = Q.opts.find(x => x.k === ans[Q.id]); if (!o || !o.fx) return;
    const sc = s.t.reduce((a, t, i) => a + (o.fx[t] || 0) * (i ? .6 : 1), 0);
    if (sc > 0 && (!best || sc > best.sc)) best = { sc, o, t: s.t.find(t => o.fx[t]) }; });
  const bits = [];
  if (best) bits.push(`올해를 돌아보며 고른 '${best.o.t}', 그 마음에 ${SONG_THEME_PHRASE[best.t]} 곡을 맞췄어요`);
  else { const sh = s.t.filter(t => (P.w[t] || 0) >= .12)[0]; if (sh) bits.push(`'${THEME_LABEL[sh]}'이 짙었던 올해에 ${SONG_THEME_PHRASE[sh]} 곡을 맞췄어요`); }
  const feel = ((qs.find(Q => Q.id === "feel") || {}).opts || []).find(o => o.k === ans.feel);
  if (NEED_PHRASE[P.need]) bits.push(`${feel ? `'${feel.t}'라고 말한 한 해의 끝에, ` : ""}${NEED_PHRASE[P.need]} 곡이에요`);
  else bits.push(`${ctx.moodName || "지금의"} 마음 좌표와 가까운 곡이에요`);
  if (bits.length < 2 && s.d >= .75 && P.depth >= .65) bits.push("가사와 결이 깊어 오래 곱씹게 되는 곡이에요");
  return `${nick}님께. ` + bits.join(". ") + ".";
}

const Engine = { QUESTIONS, QUESTIONS_AFTER, ALL_QUESTIONS, THEMES, LEX, profile, scoreSong, recommend, explain, countHits };
if (typeof module !== "undefined" && module.exports) module.exports = Engine;
if (root) root.NarrativeEngine = Engine;
})(typeof window !== "undefined" ? window : null);
