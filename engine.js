/* 2026 My Narrative — 추천 엔진 (브라우저: window.NarrativeEngine / node: require("./engine.js"))
 * 입력: { story, ans, pad }  →  프로필(목표 정서 좌표·깊이·테마 가중치·곡의 역할·장르 취향) → 곡 점수 → top-k 소프트맥스 추첨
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
/* 문항 (index.html 과 scripts/sim.js 가 공유) — 클라이언트 최종안 (10문항).
 * type: single | multi(max) | text | pad | nick
 * 선택지 → fx: 서사 테마 가중치, ve: [정서가 Δ, 각성도 Δ], d: 깊이 Δ, role: 곡의 역할, up/low: 밝은/무거운 감정 표시
 * (구 Q4 '기억하고 싶은 순간'은 Q3·Q5와 겹쳐 삭제 → 그 테마 신호를 Q2·Q3 가중치에 옮겼어요) */
const STEPS = [
  /* 1부: 노래를 고르는 질문 (약 2분) */
  { id: "storyline", type: "single", eb: "STORYLINE", q: "올해 당신의 이야기는<br>어떻게 흘러갔나요?", opts: [
    { k: "steady", t: "바라던 방향으로 차근차근 나아갔다", fx: { agency: 2.5, communion: .5 }, ve: [.25, .05], d: -.05 },
    { k: "chance", t: "예상하지 못한 기회를 만났다", fx: { explore: 2, agency: 1, communion: .5 }, ve: [.25, .2], d: -.05 },
    { k: "rise", t: "넘어지고 다시 일어서기를 반복했다", fx: { redemption: 3, contamination: .5 }, ve: [0, .1], d: .05 },
    { k: "restart", t: "익숙한 것들을 내려놓고 새롭게 시작했다", fx: { explore: 2, redemption: 1 }, ve: [.05, .1] },
    { k: "solid", t: "크게 달라지진 않았지만 단단해졌다", fx: { rest: 1.5, redemption: 1 }, ve: [.1, -.15] },
    { k: "search", t: "아직 이야기의 방향을 찾아가는 중이다", fx: { explore: 2, contamination: .5 }, ve: [-.05, 0], d: .1 },
  ]},
  { id: "theme", type: "multi", max: 3, eb: "THEME", q: "올해 당신의 서사를<br>관통하는 키워드는<br>무엇인가요?", opts: [
    { k: "challenge", t: "도전", fx: { agency: 3 }, ve: [.1, .2] },
    { k: "growth", t: "성장", fx: { agency: 1.5, redemption: 1.5 }, ve: [.15, .1] },
    { k: "love", t: "사랑", fx: { communion: 3 }, ve: [.25, .05] },
    { k: "parting", t: "이별", fx: { contamination: 3 }, ve: [-.25, -.05], d: .1 },
    { k: "bond", t: "연결", fx: { communion: 3 }, ve: [.15, 0] },
    { k: "achieve", t: "성취", fx: { agency: 3 }, ve: [.25, .2], d: -.05 },
    { k: "wander", t: "방황", fx: { explore: 2, contamination: 1 }, ve: [-.1, 0], d: .05 },
    { k: "recover", t: "회복", fx: { redemption: 3 }, ve: [.1, 0] },
    { k: "discover", t: "발견", fx: { explore: 3 }, ve: [.15, .1] },
    { k: "rest", t: "쉼", fx: { rest: 3 }, ve: [.1, -.25] },
    { k: "change", t: "변화", fx: { explore: 1.5, agency: 1.5 }, ve: [.05, .15] },
    { k: "courage", t: "용기", fx: { agency: 1.5, redemption: 1.5 }, ve: [.15, .15] },
    { k: "focus", t: "몰입", fx: { agency: 2.5, explore: .5 }, ve: [.15, .15] },
    { k: "freedom", t: "자유", fx: { explore: 2, rest: 1 }, ve: [.2, .05] },
    { k: "trust", t: "믿음", fx: { communion: 2, redemption: 1 }, ve: [.15, -.05] },
    { k: "balance", t: "균형", fx: { rest: 2, agency: .5 }, ve: [.1, -.15] },
    { k: "luck", t: "행운", fx: { explore: 1.5, communion: 1 }, ve: [.25, .1], d: -.05 },
  ]},
  { id: "emotion", type: "multi", max: 3, eb: "EMOTION OF THE YEAR", q: "올해 가장 자주 찾아왔던<br>감정은 무엇인가요?", opts: [
    { k: "flutter", t: "설렘", fx: { explore: 1, communion: 1 }, ve: [.25, .25], d: -.05, up: 1 },
    { k: "happy", t: "행복", fx: { communion: 1, rest: .5 }, ve: [.3, .1], d: -.05, up: 1 },
    { k: "thanks", t: "감사", fx: { communion: 1.5, redemption: 1 }, ve: [.2, -.05] },
    { k: "proud", t: "성취감", fx: { agency: 2 }, ve: [.25, .2], d: -.05, up: 1 },
    { k: "peace", t: "평온함", fx: { rest: 2 }, ve: [.15, -.25] },
    { k: "miss", t: "그리움", fx: { communion: 1, contamination: 1.5 }, ve: [-.15, -.1], d: .1, low: 1 },
    { k: "lonely", t: "외로움", fx: { contamination: 2 }, ve: [-.25, -.1], d: .1, low: 1 },
    { k: "anxious", t: "불안", fx: { contamination: 1.5, explore: .5 }, ve: [-.25, .15], d: .05, low: 1 },
    { k: "regret", t: "아쉬움", fx: { contamination: 1, explore: .5 }, ve: [-.15, -.05], d: .05, low: 1 },
    { k: "stuck", t: "막막함", fx: { explore: 1.5, contamination: 1 }, ve: [-.2, -.05], d: .1, low: 1 },
    { k: "fun", t: "즐거움", fx: { communion: 1, explore: 1 }, ve: [.3, .2], d: -.05, up: 1 },
    { k: "sure", t: "자신감", fx: { agency: 2 }, ve: [.2, .2], d: -.05, up: 1 },
    { k: "relief", t: "후련함", fx: { redemption: 2 }, ve: [.2, 0], up: 1 },
    { k: "tired", t: "지침", fx: { contamination: 1, rest: 1 }, ve: [-.2, -.2], d: .1, low: 1 },
    { k: "envy", t: "부러움", fx: { contamination: 1, agency: 1 }, ve: [-.1, .1], d: .05, low: 1 },
  ]},
  { id: "next", type: "single", eb: "NEXT CHAPTER", q: "다가오는 새해,<br>어떤 이야기를<br>써 내려가고 싶나요?", opts: [
    { k: "wider", t: "더 넓은 세상으로 나아가는 이야기", fx: { explore: 1.5, agency: .5 }, ve: [.1, .1], role: "fire" },
    { k: "self", t: "나 자신을 더 사랑하는 이야기", fx: { rest: 1, redemption: 1 }, ve: [.05, -.05], role: "stay" },
    { k: "dream", t: "오랫동안 꿈꿔온 것을 이루는 이야기", fx: { agency: 2 }, ve: [.1, .15], role: "fire" },
    { k: "people", t: "소중한 사람들과 함께하는 이야기", fx: { communion: 2 }, ve: [.1, 0], role: "lift" },
    { k: "ease", t: "잃어버린 여유를 되찾는 이야기", fx: { rest: 2 }, ve: [.05, -.15], role: "stay" },
    { k: "free", t: "정해진 결말 없이 자유롭게 흘러가는 이야기", fx: { explore: 1.5, rest: .5 }, ve: [.05, 0], role: "deep" },
  ]},
  { id: "genre", type: "multi", max: 3, eb: "YOUR MUSIC TASTE", q: "평소 어떤 음악을<br>즐겨 듣나요?", sub: "이 답을 더해 올해의 OST를 바로 찾아드릴게요.", opts: [
    { k: "pop", t: "Pop" }, { k: "kpop", t: "K-Pop" }, { k: "rnb", t: "R&B" }, { k: "soul", t: "Soul" }, { k: "hiphop", t: "Hip-Hop" },
    { k: "indie", t: "Indie" }, { k: "rock", t: "Rock" }, { k: "band", t: "Band" }, { k: "jazz", t: "Jazz" }, { k: "electronic", t: "Electronic" },
    { k: "ballad", t: "Ballad" }, { k: "classical", t: "Classical" }, { k: "ost", t: "OST" }, { k: "any", t: "장르에 상관없이 추천받을래요", only: 1 },
  ]},
  { id: "nick", type: "nick", eb: "YOUR SIGNATURE", q: "이 이야기의 주인공을<br>어떤 이름으로 기억할까요?", sub: "행사장 스크린에 표시될 닉네임을 입력해 주세요.", ph: "닉네임", max: 10 },
  /* 2부: 노래를 올린 뒤, 들으면서 쓰는 질문 (약 4분) */
  { id: "future", part: 2, type: "text", eb: "NEXT NARRATIVE", q: "내년 이맘때쯤,<br>당신이 성취해 내고<br>싶은 것은 무엇인가요?",
    sub: "거창한 목표가 아니어도 좋아요. 1년 뒤, 당신이 되어 있기를 바라는 모습을 남겨주세요.", ph: "1년 뒤의 나는…", max: 60, line: 1 },
  { id: "insta", part: 2, type: "text", line: 1, eb: "YOUR FEED", q: "인스타그램을<br>쓰고 있나요?",
    sub: "오늘 이곳에서 소중한 인연이나 동료를<br>만날지도 모르는 일이에요.", ph: "@아이디", max: 30, at: 1 },
  { id: "first", part: 2, type: "text", line: 1, eb: "FIRST TIME", q: "올해 처음<br>해본 일이 있나요?",
    sub: "작은 것이어도 괜찮아요. 처음은 늘 이야기가 되니까요.", ph: "올해 나는 처음으로…", max: 100 },
  { id: "thanks", part: 2, type: "single", eb: "SUPPORTING CAST", q: "올해 가장 고마웠던<br>사람은 누구인가요?", opts: [
    { k: "family", t: "가족" }, { k: "friend", t: "오랜 친구" }, { k: "lover", t: "연인" }, { k: "mate", t: "함께 일한 동료" }, { k: "new", t: "올해 새로 만난 사람" }, { k: "me", t: "나 자신" },
  ]},
  { id: "pad", part: 2, type: "pad", eb: "EMOTION MAP", q: "한 해의 끝에 선 지금,<br>당신의 마음은<br>어디쯤 있나요?", sub: "지금의 마음과 가장 가까운 곳에 원을 옮겨보세요." },
  { id: "birth", part: 2, type: "birth", eb: "CHAPTER ONE", q: "당신의 이야기가<br>처음 시작된 날은<br>언제인가요?",
    sub: "태어난 날을 알려주세요. 시간까지 알면 이야기가 더 선명해져요.", note: "리포트에만 반영되고 화면에는 공개되지 않아요." },
];
const QUESTIONS = STEPS.filter(s => s.opts && s.id !== "genre" && s.id !== "thanks");   // 프로필에 쓰이는 선택형 문항
const ALL_QUESTIONS = QUESTIONS;
/* 장르 선택지 → songs.js 의 g 태그 (g 는 "pop/electronic" 처럼 여러 개 가능) */
const GENRE_TAGS = { pop: ["pop"], kpop: ["kpop"], rnb: ["rnb"], soul: ["soul"], hiphop: ["hiphop"], indie: ["indie", "kindie"], rock: ["rock"],
  band: ["band", "rock"], jazz: ["jazz"], electronic: ["electronic"], ballad: ["ballad"], classical: ["classical"], ost: ["ost"] };
const songTags = s => s._tags || (s._tags = String(s.g || "").split("/"));
/* 곡의 역할 ↔ 어울리는 곡 테마 (stay=안아주는, lift=밝게 끌어올리는, fire=앞으로 밀어주는, deep=곱씹게 하는) */
const NEED_THEME = { stay: { communion: .35, redemption: .25, rest: .25, contamination: .15 }, lift: { redemption: .4, agency: .3, communion: .1 },
  deep: { contamination: .35, explore: .3, rest: .1 }, fire: { agency: .45, redemption: .2, explore: .1 } };
const clamp = x => Math.max(0, Math.min(1, x));
function countHits(text, words) { let n = 0; words.forEach(w => { let i = 0; while ((i = text.indexOf(w, i)) !== -1) { n++; i += w.length; } }); return n; }

const arr = x => Array.isArray(x) ? x : x == null ? [] : [x];
/* input: { story(Q7 글), ans:{prologue, storyline, theme:[], emotion:[], next, genre:[]}, pad:{v,e,d} } → 프로필 */
function profile(input, questions) {
  const txt = String(input.story || "").replace(/\s+/g, " "), ans = input.ans || {};
  const th = {}, hits = {};
  THEMES.forEach(k => { hits[k] = countHits(txt, LEX[k]); th[k] = hits[k] * 1.2; });
  let dv = 0, de = 0, dd = 0, nq = 0, up = 0, low = 0;
  (questions || QUESTIONS).forEach(Q => {
    const ks = arr(ans[Q.id]), os = Q.opts.filter(x => ks.includes(x.k)); if (!os.length) return;
    const w = 1 / Math.sqrt(os.length);   // 여러 개 고르면 하나하나는 조금 약하게
    os.forEach(o => { Object.entries(o.fx || {}).forEach(([k, v]) => th[k] += v * 1.2 * w);
      if (o.ve) { dv += o.ve[0] * w; de += o.ve[1] * w; } dd += (o.d || 0) * w; up += o.up || 0; low += o.low || 0; });
    nq++; });
  if (nq) { dv /= Math.sqrt(nq); de /= Math.sqrt(nq); }   // 같은 방향이면 더 강하게, 하지만 폭주하지 않게
  const pos = countHits(txt, LEX.pos), neg = countHits(txt, LEX.neg), hi = countHits(txt, LEX.hi), lo = countHits(txt, LEX.lo);
  const tv = (pos + neg) ? pos / (pos + neg) : .5, te = (hi + lo) ? hi / (hi + lo) : .5;
  const pd = input.pad || { v: .5, e: .5 };
  // 감정 지도를 아직 안 찍었으면(노래를 먼저 고를 때) 고른 답만으로 더 뚜렷하게 잡아요
  const v = input.pad ? clamp(pd.v * .55 + tv * .1 + (.5 + dv) * .35) : clamp(.36 + dv + tv * .1), e = input.pad ? clamp(pd.e * .55 + te * .1 + (.5 + de) * .35) : clamp(.4 + de + te * .1);
  const sorted = Object.entries(th).sort((a, b) => b[1] - a[1]);
  const total = Object.values(th).reduce((a, b) => a + b, 0) || 1;
  const w = {}; THEMES.forEach(k => w[k] = th[k] / total);
  // 곡의 역할: 다음 챕터(Q5)가 기본, 외로움·불안 같은 감정이 짙으면 '안아주는' 쪽으로, 설렘·성취감이 짙으면 '끌어올리는' 쪽으로
  const nx = ((questions || QUESTIONS).find(Q => Q.id === "next") || { opts: [] }).opts.find(o => o.k === ans.next);
  let need = nx ? nx.role : (v < .45 ? "stay" : "lift");
  if (low >= 2 && low > up) need = "stay";
  else if (low >= 1 && low > up && need === "fire") need = "lift";
  else if (up >= 1 && up > low && (need === "stay" || need === "deep")) need = "lift";
  const tgt = { v, e };
  if (need === "lift") { tgt.v = clamp(v + .2); tgt.e = clamp(e + .05); }
  if (need === "fire") { tgt.v = clamp(v + .15); tgt.e = clamp(e + .25); }
  if (need === "deep") { tgt.e = clamp(e - .1); }
  if (need === "stay") { tgt.v = clamp(v * .9 + .05); tgt.e = clamp(e * .8); }
  const len = txt.replace(/\s/g, "").length;
  const depth = clamp((need === "deep" ? .8 : need === "stay" ? .7 : need === "fire" ? .35 : .45) + dd + ((pd.d != null ? pd.d : .5) - .5) * .3
    + (w.contamination + w.explore - w.agency * .5) * .25 + (len > 200 ? .05 : 0));
  const genres = new Set(); arr(ans.genre).forEach(k => (GENRE_TAGS[k] || []).forEach(t => genres.add(t)));
  return { type: sorted[0][0], sorted, th, w, total, hits, v, e, tgt, depth, need, ans, len, genres, up, low };
}

let GENRE_BOOST = 1.1;
const VIBE = new Set(["indie", "kindie", "classical", "jazz"]);
/* 곡 하나 점수 + 기여 요소(설명용) */
function scoreSong(s, P) {
  const parts = {};
  // 곡 목록이 감상용(차분~중간)이라, 사람의 좌표를 곡들이 있는 범위로 옮겨서 비교해요
  parts.mood = -Math.hypot(s.v - (.2 + P.tgt.v * .42), s.e - (.1 + P.tgt.e * .36)) * 3.6;
  // 행사장 분위기: 인디·클래식·재즈가 조금 더 자주 나오게
  parts.vibe = songTags(s).some(t => VIBE.has(t)) ? .3 : 0;
  parts.depth = -Math.abs(s.d - P.depth) * .8;
  // 테마: 곡의 1·2순위 테마 × 사용자의 테마 비중
  parts.theme = s.t.reduce((a, t, i) => a + (P.w[t] || 0) * (i ? .9 : s.t.length === 1 ? 2 : 1.5), 0)
    + (s.t[0] === P.type ? .25 : s.t.includes(P.type) ? .12 : 0);
  // 역할: 크레딧 곡에 바란 역할과 곡 테마의 궁합
  const nt = NEED_THEME[P.need] || {};
  parts.role = s.t.reduce((a, t, i) => a + (nt[t] || 0) * (i ? .6 : 1), 0);
  // 취향: 고른 장르면 가산점 (하드 필터 아님)
  parts.genre = P.genres && P.genres.size && songTags(s).some(t => P.genres.has(t)) ? GENRE_BOOST : 0;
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

/* 여덟 가지 유형. 답마다 어울리는 유형에 점수를 주고, 유형별 평균·편차(KIND_NORM)로 맞춰 고르게 비교해요
 * KIND_NORM 은 scripts/sim.js 로 다시 계산할 수 있어요 (점수를 바꾸면 함께 갱신) */
const KIND_FX = {
  prologue: { hope: { link: .6, seek: .6 }, run: { drive: 1.5 }, change: { loop: 1.2 }, calm: { calm: 1.5 }, lost: { seek: .7, write: .7 }, plain: { deep: 1.2 } },
  storyline: { steady: { drive: 2 }, chance: { link: 1, seek: 1 }, rise: { loop: 3 }, restart: { loop: 1, seek: 1 }, solid: { deep: 2.5, calm: .5 }, search: { seek: 1, write: 1.5 } },
  theme: { challenge: { drive: 2 }, growth: { loop: 1, drive: .7, deep: .5 }, love: { warm: 3 }, parting: { write: 3 }, bond: { link: 3 }, achieve: { drive: 3 }, wander: { write: 1.5, seek: 1 },
    recover: { loop: 3 }, discover: { seek: 3 }, rest: { calm: 3 }, change: { loop: 1, seek: 1 }, courage: { drive: 1, link: .7, loop: .7 },
    focus: { drive: 2, deep: 1 }, freedom: { seek: 2, calm: 1 }, trust: { link: 1.5, warm: 1.5 }, balance: { calm: 3 }, luck: { link: 1, seek: 1, warm: .5 } },
  emotion: { flutter: { warm: 1, seek: 1 }, happy: { warm: 2 }, thanks: { link: 1.5, warm: 1 }, proud: { drive: 2 }, peace: { calm: 2.5 }, miss: { write: 2.5, warm: .5 }, lonely: { deep: 2.2 }, anxious: { deep: 1.2, drive: .5 }, regret: { write: 1.5, loop: .6 }, stuck: { seek: .8, deep: .8, loop: .5 },
    fun: { warm: 1.5, link: 1 }, sure: { drive: 2 }, relief: { loop: 2, calm: .5 }, tired: { deep: 1.2, calm: .8 }, envy: { drive: .8, write: 1 } },
  next: { wider: { seek: 2 }, self: { calm: .8, warm: .8, deep: .8 }, dream: { drive: 1.5, loop: .5 }, people: { link: 2, warm: .8 }, ease: { calm: 2 }, free: { write: 1, seek: .7 } },
};
const KINDS = ["drive", "warm", "link", "loop", "seek", "deep", "write", "calm"];
const KIND_NORM = { drive: [3.16, 1.71], warm: [1.64, 1.04], link: [1.31, 1.21], loop: [2.06, 1.44], seek: [1.93, 1.26], deep: [1.37, 1.13], write: [0.85, 1.07], calm: [1.53, 1.26] };
function kindScores(input) {
  const ans = input.ans || {}, sc = Object.fromEntries(KINDS.map(k => [k, 0]));
  Object.entries(KIND_FX).forEach(([q, m]) => { const ks = arr(ans[q]); ks.forEach(k => Object.entries(m[k] || {}).forEach(([t, v]) => sc[t] += v / Math.sqrt(ks.length))); });
  const p = input.pad; if (p) { sc.drive += p.e * p.v * 1.5; sc.warm += p.v * .8; sc.calm += (1 - p.e) * p.v * 1.5; sc.deep += (1 - p.e) * (1 - p.v) * 1.5; sc.loop += p.e * (1 - p.v) * .8; }
  if (String(input.story || "").replace(/\s/g, "").length > 80) sc.write += 1;
  return sc;
}
function kindOf(input) {
  const sc = kindScores(input), z = k => { const [m, d] = KIND_NORM[k] || [0, 1]; return (sc[k] - m) / d; };
  return KINDS.slice().sort((a, b) => z(b) - z(a))[0];
}
const labels = (id, ks) => { const Q = STEPS.find(q => q.id === id); return arr(ks).map(k => (Q.opts.find(o => o.k === k) || {}).t).filter(Boolean); };
const ROLE_PHRASE = { stay: "지금의 마음을 그대로 안아주는", lift: "한 뼘 더 밝은 쪽으로 데려가는",
  deep: "천천히 곱씹으며 정리하게 하는", fire: "새 챕터의 첫 장면처럼 앞으로 밀어주는" };
/* 매칭 이유: 키워드·감정 → 곡 테마 → 다음 챕터 */
function explain(pick, P, ctx) {
  const s = pick.s, nick = (ctx && ctx.nick) || "당신", ans = P.ans || {};
  const kw = labels("theme", ans.theme), em = labels("emotion", ans.emotion), nx = labels("next", ans.next)[0];
  const q = a => a.map(x => `'${x}'`).join(", ");
  const sh = s.t.find(t => (P.w[t] || 0) >= .1) || s.t[0];
  const bits = [];
  if (kw.length && em.length) bits.push(`${q(kw)}의 한 해, ${q(em)}의 마음이 자주 찾아왔죠`);
  else if (kw.length) bits.push(`${q(kw)}의 한 해였죠`);
  else if (em.length) bits.push(`${q(em)}의 마음이 자주 찾아온 한 해였죠`);
  bits.push(`그 서사에 ${SONG_THEME_PHRASE[sh]} 곡을 맞췄어요`);
  bits.push(nx ? `'${nx}'를 향해, ${ROLE_PHRASE[P.need]} 곡이에요` : `${ROLE_PHRASE[P.need]} 곡이에요`);
  return `${nick}님께. ` + bits.join(". ") + ".";
}


const Engine = { KINDS, KIND_NORM, kindScores, kindOf, STEPS, QUESTIONS, ALL_QUESTIONS, GENRE_TAGS, songTags, labels, NEED_THEME, setGenreBoost: b => GENRE_BOOST = b, THEMES, LEX, profile, scoreSong, recommend, explain, countHits };
if (typeof module !== "undefined" && module.exports) module.exports = Engine;
if (root) root.NarrativeEngine = Engine;
})(typeof window !== "undefined" ? window : null);
