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
  { id: "prologue", type: "single", eb: "PROLOGUE", q: "올해를 시작할 때의 당신은<br>어떤 사람이었나요?", sub: "떠오르는 대로 골라주세요. 고르는 속도와 망설임도 리포트에 담겨요.", opts: [
    { k: "hope", t: "새로운 시작에 부풀어 있던 사람", fx: { explore: 1.5, agency: 1 }, ve: [.2, .2], d: -.05 },
    { k: "run", t: "무언가를 이루기 위해 달려가던 사람", fx: { agency: 2.5 }, ve: [.1, .25] },
    { k: "change", t: "변화가 필요하다고 느끼던 사람", fx: { redemption: 1, explore: 1, contamination: .5 }, ve: [-.05, .05], d: .05 },
    { k: "calm", t: "그저 평온한 일상을 바랐던 사람", fx: { rest: 2 }, ve: [.1, -.2] },
    { k: "lost", t: "어디로 가야 할지 고민하던 사람", fx: { explore: 2 }, ve: [-.05, 0], d: .05 },
    { k: "plain", t: "별다른 기대 없이 하루를 살아가던 사람", fx: { rest: 1, contamination: .5 }, ve: [-.05, -.15], d: .05 },
  ]},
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
  ]},
  { id: "next", type: "single", eb: "NEXT CHAPTER", q: "다가오는 새해,<br>어떤 이야기를<br>써 내려가고 싶나요?", opts: [
    { k: "wider", t: "더 넓은 세상으로 나아가는 이야기", fx: { explore: 1.5, agency: .5 }, ve: [.1, .1], role: "fire" },
    { k: "self", t: "나 자신을 더 사랑하는 이야기", fx: { rest: 1, redemption: 1 }, ve: [.05, -.05], role: "stay" },
    { k: "dream", t: "오랫동안 꿈꿔온 것을 이루는 이야기", fx: { agency: 2 }, ve: [.1, .15], role: "fire" },
    { k: "people", t: "소중한 사람들과 함께하는 이야기", fx: { communion: 2 }, ve: [.1, 0], role: "lift" },
    { k: "ease", t: "잃어버린 여유를 되찾는 이야기", fx: { rest: 2 }, ve: [.05, -.15], role: "stay" },
    { k: "free", t: "정해진 결말 없이 자유롭게 흘러가는 이야기", fx: { explore: 1.5, rest: .5 }, ve: [.05, 0], role: "deep" },
  ]},
  { id: "untold", type: "text", eb: "UNTOLD STORY", q: "아직 들려주지 못한<br>당신의 이야기가 있나요?",
    sub: "앞선 질문에 담지 못한 올해의 이야기를 자유롭게 남겨주세요. 기억에 남는 장면, 사람, 사건, 감정 등 무엇이든 좋습니다.",
    ph: "당신만의 이야기를 들려주세요.", max: 600, note: "행사장 화면에 공개되지 않는 답변" },
  { id: "place", type: "text", line: 1, eb: "SCENE", q: "올해 가장 자주<br>머물렀던 곳은<br>어디인가요?",
    sub: "동네, 카페, 사무실, 도시 어디든 좋아요.", ph: "예) 합정동 단골 카페", max: 40 },
  { id: "first", type: "text", line: 1, eb: "FIRST TIME", q: "올해 처음<br>해본 일이 있나요?",
    sub: "작은 것이어도 괜찮아요. 처음은 늘 이야기가 되니까요.", ph: "예) 혼자 떠난 첫 해외여행", max: 50 },
  { id: "thanks", type: "text", line: 1, eb: "SUPPORTING CAST", q: "올해 가장 고마웠던<br>사람은 누구인가요?",
    sub: "이름 대신 관계로 적어도 좋아요.", ph: "예) 늘 먼저 연락해 준 대학 동기", max: 40 },
  { id: "photo", type: "photo", eb: "STILL CUT", q: "올해를 담은<br>사진 한 장을<br>골라주세요",
    sub: "가장 오래 들여다본 사진이면 좋아요. 리포트를 쓰는 데만 쓰이고 저장되지 않아요." },
  { id: "pad", type: "pad", eb: "EMOTION MAP", q: "한 해의 끝에 선 지금,<br>당신의 마음은<br>어디쯤 있나요?", sub: "지금의 마음과 가장 가까운 곳에 원을 옮겨보세요." },
  { id: "genre", type: "multi", max: 3, eb: "YOUR MUSIC TASTE", q: "평소 어떤 음악을<br>즐겨 듣나요?", sub: "당신의 취향을 더해, 올해의 OST를 찾아드릴게요.", opts: [
    { k: "pop", t: "Pop" }, { k: "kpop", t: "K-Pop" }, { k: "rnb", t: "R&B" }, { k: "soul", t: "Soul" }, { k: "hiphop", t: "Hip-Hop" },
    { k: "indie", t: "Indie" }, { k: "rock", t: "Rock" }, { k: "band", t: "Band" }, { k: "jazz", t: "Jazz" }, { k: "electronic", t: "Electronic" },
    { k: "ballad", t: "Ballad" }, { k: "classical", t: "Classical" }, { k: "ost", t: "OST" }, { k: "any", t: "장르에 상관없이 추천받을래요", only: 1 },
  ]},
  { id: "future", type: "text", eb: "NEXT NARRATIVE", q: "내년 이맘때쯤,<br>당신이 성취해 내고<br>싶은 것은 무엇인가요?",
    sub: "거창한 목표가 아니어도 좋아요. 1년 뒤, 당신이 되어 있기를 바라는 모습을 남겨주세요.", ph: "1년 뒤의 나는…", max: 60, line: 1,
    note: "당신이 꿈꾸는 내년의 모습은 추천받은 음악과 함께 오늘의 행사장 스크린에 공개됩니다." },
  { id: "birth", type: "birth", eb: "CHAPTER ONE", q: "당신의 이야기가<br>처음 시작된 날은<br>언제인가요?",
    sub: "태어난 날을 알려주세요. 시간까지 알면 이야기가 더 선명해져요.", note: "리포트에만 반영되고 화면에는 공개되지 않아요." },
  { id: "insta", type: "text", line: 1, eb: "YOUR FEED", q: "인스타그램을<br>쓰고 있나요?",
    sub: "오늘 비슷한 한 해를 보낸 사람과 연결해 드리고, 공개 게시물 속 올해의 장면도 리포트에 담아볼게요.", ph: "@아이디", max: 30, at: 1,
    note: "오늘 연결된 사람들에게 아이디가 보여요. 게시물은 리포트에만 참고하고 따로 저장하지 않아요." },
  { id: "nick", type: "nick", eb: "YOUR SIGNATURE", q: "이 이야기의 주인공을<br>어떤 이름으로 기억할까요?", sub: "행사장 스크린에 표시될 닉네임을 입력해 주세요.", ph: "닉네임", max: 10 },
];
const QUESTIONS = STEPS.filter(s => s.opts && s.id !== "genre");   // 프로필에 쓰이는 선택형 문항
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
  const v = clamp(pd.v * .55 + tv * .1 + (.5 + dv) * .35), e = clamp(pd.e * .55 + te * .1 + (.5 + de) * .35);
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
/* 곡 하나 점수 + 기여 요소(설명용) */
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


/* ───────── 비슷한 한 해 매칭: 대기열의 다른 참가자와 곡을 겹쳐 2~3명이 한 곡을 함께 들어요 ─────────
 * me / other: { type, ans:{theme[],emotion[],next,storyline,prologue}, pad:{e,v} }
 * 0~1 점수. 키워드·감정 겹침이 가장 크고, 마음 좌표 거리·서사 유형·다음 챕터가 보조. */
const jac = (a, b) => { a = arr(a); b = arr(b); if (!a.length || !b.length) return 0; const B = new Set(b), n = a.filter(x => B.has(x)).length; return n / (a.length + b.length - n); };
function similarity(me, o) {
  const A = me.ans || {}, B = o.ans || {};
  const kw = jac(A.theme, B.theme), em = jac(A.emotion, B.emotion);
  const pd = me.pad && o.pad ? Math.max(0, 1 - Math.hypot(me.pad.e - o.pad.e, me.pad.v - o.pad.v) / .6) : .4;
  const ty = me.type && me.type === o.type ? 1 : 0;
  const nx = A.next && A.next === B.next ? 1 : 0, sl = A.storyline && A.storyline === B.storyline ? 1 : 0;
  return .3 * kw + .25 * em + .2 * pd + .12 * ty + .08 * nx + .05 * sl;
}
/* 함께 겹친 키워드·감정 (화면 문구용) */
function sharedLabels(me, o) {
  const A = me.ans || {}, B = o.ans || {}, inter = (a, b) => arr(a).filter(x => arr(b).includes(x));
  return { theme: labels("theme", inter(A.theme, B.theme)), emotion: labels("emotion", inter(A.emotion, B.emotion)) };
}
/* rows: 대기 중(queued) 참가자들 { id, nickname, song_title, artist, spotify_uri, type, ans, pad }
 * 같은 곡끼리 그룹 → 정원(max, 기본 3) 미만이고 평균 유사도가 기준(min) 이상인 그룹 중 최고점 */
function findMatch(me, rows, opts) {
  opts = opts || {}; const max = opts.max || 3, min = opts.min != null ? opts.min : .45;
  const groups = new Map();
  (rows || []).forEach(r => { if (!r || !r.song_title) return; const k = norm(r.song_title) + "|" + norm(r.artist);
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  let best = null;
  for (const members of groups.values()) {
    if (members.length >= max) continue;
    const sims = members.map(r => similarity(me, r)), score = sims.reduce((a, b) => a + b, 0) / sims.length;
    if (score >= min && (!best || score > best.score)) best = { score, members, sims };
  }
  if (!best) return null;
  const top = best.members[best.sims.indexOf(Math.max(...best.sims))];
  return { score: best.score, members: best.members, song: { title: top.song_title, artist: top.artist, uri: top.spotify_uri || "" }, shared: sharedLabels(me, top) };
}

const Engine = { STEPS, QUESTIONS, ALL_QUESTIONS, GENRE_TAGS, songTags, labels, NEED_THEME, setGenreBoost: b => GENRE_BOOST = b, THEMES, LEX, profile, scoreSong, recommend, explain, countHits, similarity, sharedLabels, findMatch };
if (typeof module !== "undefined" && module.exports) module.exports = Engine;
if (root) root.NarrativeEngine = Engine;
})(typeof window !== "undefined" ? window : null);
