/* 2026 My Narrative — 사주 팔자(四柱八字) 계산 (브라우저: window.Saju / node: require("./saju.js"))
 *
 * 입력: { y, m, d, h?, mi? }  (한국 표준시 기준 양력 생년월일, 태어난 시각은 선택)
 * 출력: 연·월·일·시주, 일간, 오행 분포, 2026 병오년(丙午年)과의 십신 관계
 *
 * 계산 기준 (국내 만세력에서 널리 쓰는 방식)
 * - 연주: 입춘(태양 황경 315°)에 해가 바뀜
 * - 월주: 12절기(황경 315°부터 30°마다)로 달이 바뀜. 월간은 연간에서 정해짐(甲己年 → 丙寅月 …)
 * - 일주: 율리우스 적일(JDN) 60갑자 순환. 2000-01-01 = 戊午日
 * - 시주: 진태양시 근사. 서울 경도(127°E)와 표준 자오선(135°E)의 차이로 30분 보정
 *         23시 이후(보정 후)는 다음 날 子時로 봄(자시 일주 교체)
 * - 1987·1988년 한국 서머타임 기간은 1시간을 빼고 계산
 * - 십성 분포: 일간을 뺀 글자(천간 + 지지 본기). 겉에 없고 지장간에만 있으면 '속에 품은' 것으로 봄
 * - 직업의 바탕은 월지 십성(『자평진전』의 월령 중심 격국), 가까운 관계는 일지(배우자궁). 성별은 묻지 않아 배우자성은 쓰지 않음
 * - 2027 정미년: 천간 丁, 지지 未(지장간 丁乙己)가 일간·원국과 맺는 십성과 합충형해, 달마다의 월건
 * - 태양 황경: Meeus, Astronomical Algorithms 25장 저정밀 식(오차 약 0.01° ≈ 15분)
 *   → 절입 시각 ±15분 안에 태어난 경우만 월주가 달라질 수 있어요.
 */
(function (root) {
const STEM = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const STEM_H = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCH = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const BRANCH_H = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const EL = ["목", "화", "토", "금", "수"];   // 木火土金水
const EL_H = ["木", "火", "土", "金", "水"];
const STEM_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const BRANCH_YANG = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0];   // 체(體) 기준 음양
const BRANCH_MAIN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];    // 지지 정기(본기) 천간 — 십신 판단용 (子=癸, 午=丁, 巳=丙, 亥=壬 …)

const HIDE = [[8, 9], [9, 7, 5], [4, 2, 0], [0, 1], [1, 9, 4], [4, 6, 2], [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, 7], [7, 3, 4], [4, 0, 8]];   // 지장간 (여기·중기·정기)
const GROUP = ["비겁", "식상", "재성", "관성", "인성"];
const mod = (a, n) => ((a % n) + n) % n;
const rad = x => x * Math.PI / 180;

function jdUT(y, m, d, hh) {   // 그레고리력 → 율리우스일 (UT)
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + hh / 24;
}
function sunLon(jd) {   // 겉보기 태양 황경 (도)
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + .0003032 * T * T;
  const M = rad(357.52911 + 35999.05029 * T - .0001537 * T * T);
  const C = (1.914602 - .004817 * T - .000014 * T * T) * Math.sin(M) + (.019993 - .000101 * T) * Math.sin(2 * M) + .000289 * Math.sin(3 * M);
  const om = rad(125.04 - 1934.136 * T);
  return mod(L0 + C - .00569 - .00478 * Math.sin(om), 360);
}
function jdn(y, m, d) { return Math.floor(jdUT(y, m, d, 12) + .5); }
const inDST = (y, m, d) => {   // 한국 서머타임 (1987·1988)
  const v = y * 1e4 + m * 100 + d;
  return (v >= 19870510 && v < 19871011) || (v >= 19880508 && v < 19881009);
};
const pillar = (s, b) => ({ s, b, ko: STEM[s] + BRANCH[b], hanja: STEM_H[s] + BRANCH_H[b] });

/* 십신(十神): 일간 기준 다른 글자와의 관계 */
const TEN = [["비견", "겁재"], ["식신", "상관"], ["편재", "정재"], ["편관", "정관"], ["편인", "정인"]];
function tenGod(dayStem, otherStem) {
  const a = STEM_EL[dayStem], b = STEM_EL[otherStem], rel = mod(b - a, 5);   // 0 같음 1 내가 생함 2 내가 극함 3 나를 극함 4 나를 생함
  return TEN[rel][(dayStem % 2) === (otherStem % 2) ? 0 : 1];
}

function calc(input) {
  const y0 = +input.y, m0 = +input.m, d0 = +input.d;
  if (!y0 || !m0 || !d0) return null;
  const knowTime = input.h != null && input.h !== "";
  let hh = knowTime ? +input.h + (+input.mi || 0) / 60 : 12;
  if (knowTime && inDST(y0, m0, d0)) hh -= 1;
  // 절기 판단은 실제 시각(KST → UT)으로
  const jd = jdUT(y0, m0, d0, hh - 9);
  const lon = sunLon(jd);
  // 연주: 입춘 전이면 전년도
  let sy = y0; if (m0 <= 2 && (lon < 315 && lon >= 240)) sy -= 1;
  const ys = mod(sy - 4, 10), yb = mod(sy - 4, 12);
  // 월주: 寅月(입춘 315°)부터 30°씩
  const mi = Math.floor(mod(lon - 315, 360) / 30);
  const ms = mod((ys % 5) * 2 + 2 + mi, 10), mb = mod(2 + mi, 12);
  // 일주·시주: 진태양시(−30분) 기준, 23시 이후는 다음 날
  let lt = hh - .5, dayShift = 0;
  if (lt >= 23) dayShift = 1; if (lt < 0) { dayShift = -1; lt += 24; }
  const dn = jdn(y0, m0, d0) + dayShift, dIdx = mod(dn + 49, 60);
  const ds = dIdx % 10, db = dIdx % 12;
  let hp = null;
  if (knowTime) { const hb = Math.floor(mod(lt + 1, 24) / 2); hp = pillar(mod((ds % 5) * 2 + hb, 10), hb); }
  const P = { year: pillar(ys, yb), month: pillar(ms, mb), day: pillar(ds, db), hour: hp };

  // 오행 분포 (천간 + 지지 본기 오행, 시주를 모르면 6글자)
  const cnt = [0, 0, 0, 0, 0];
  [P.year, P.month, P.day, P.hour].filter(Boolean).forEach(p => { cnt[STEM_EL[p.s]]++; cnt[BRANCH_EL[p.b]]++; });
  const total = cnt.reduce((a, b) => a + b, 0);
  const order = [0, 1, 2, 3, 4].sort((a, b) => cnt[b] - cnt[a]);
  const lacking = [0, 1, 2, 3, 4].filter(i => !cnt[i]);

  // 일간의 힘(신강/신약) 간이 판단: 같은 오행·나를 생하는 오행 비중 + 월령(월지)이 돕는지
  const dEl = STEM_EL[ds], support = cnt[dEl] + cnt[mod(dEl - 1, 5)];
  const monthHelps = [dEl, mod(dEl - 1, 5)].includes(BRANCH_EL[mb]);
  const strength = support + (monthHelps ? 1.5 : 0) >= total / 2 + .5 ? "강" : "약";

  // 2026 병오년(丙午年) 세운과의 관계
  const Y26 = { s: 2, b: 6 };
  const year2026 = {
    pillar: pillar(Y26.s, Y26.b),
    stemGod: tenGod(ds, Y26.s), branchGod: tenGod(ds, BRANCH_MAIN[Y26.b]),
    clashWithDay: mod(db - Y26.b, 12) === 6,         // 子午沖 등 일지 충
    sameBranchAsYear: yb === Y26.b,
  };
  const Y27 = { s: 3, b: 7 };   // 2027 정미년(丁未年)
  const year2027 = { pillar: pillar(Y27.s, Y27.b), stemGod: tenGod(ds, Y27.s), branchGod: tenGod(ds, BRANCH_MAIN[Y27.b]) };

  /* 십성으로 본 짜임새 */
  const gi = o => mod(STEM_EL[o] - dEl, 5);   // 0 비겁 1 식상 2 재성 3 관성 4 인성
  const pos = [["year", P.year], ["month", P.month], ["day", P.day], ["hour", P.hour]].filter(x => x[1]);
  const grp = [0, 0, 0, 0, 0], inner = [0, 0, 0, 0, 0];
  pos.forEach(([k, p]) => { if (k !== "day") grp[gi(p.s)]++; grp[gi(BRANCH_MAIN[p.b])]++; HIDE[p.b].forEach(s => inner[gi(s)]++); });
  const monthG = gi(BRANCH_MAIN[mb]), top = [0, 1, 2, 3, 4].sort((a, b) => grp[b] - grp[a] || (b === monthG) - (a === monthG))[0];
  const main = grp[top] >= grp[monthG] + 2 ? top : monthG;
  /* 2027 未 와 원국 지지 */
  const REL = { 6: "합", 1: "충", 10: "형", 0: "해", 11: "반합", 3: "반합" };
  const ties = pos.map(([k, p]) => ({ at: k, rel: REL[p.b] })).filter(x => x.rel);
  const stemTie = ds === 8 ? "합" : ds === 9 ? "충" : null;   // 丁壬합, 丁癸충
  const months27 = Array.from({ length: 12 }, (_, i) => { const s = mod(8 + i, 10), b = mod(2 + i, 12); return { m: i === 11 ? 1 : i + 2, ko: STEM[s] + BRANCH[b], g: [gi(s), gi(BRANCH_MAIN[b])], god: [tenGod(ds, s), tenGod(ds, BRANCH_MAIN[b])] }; });
  const best = gs => months27.slice(0, 11).map(x => ({ m: x.m, n: x.g.filter(g => gs.includes(g)).length + (gs[0] === x.g[1] ? .5 : 0) })).sort((a, b) => b.n - a.n || a.m - b.m).slice(0, 2).map(x => x.m).sort((a, b) => a - b);
  const tens = { count: grp, inner, main, monthGod: tenGod(ds, BRANCH_MAIN[mb]), dayGod: tenGod(ds, BRANCH_MAIN[db]), dayG: gi(BRANCH_MAIN[db]), ties, stemTie, months27,
    best: { job: best([3, 4]), money: best([2, 1]), love: best([1, 4]) }, season: [5, 6, 7].includes(mb) ? "여름" : [11, 0, 1].includes(mb) ? "겨울" : [2, 3, 4].includes(mb) ? "봄" : "가을" };

  return {
    tens, pillars: P, knowTime, solarYear: sy, animal: ANIMAL[yb],
    dayMaster: { stem: STEM[ds], hanja: STEM_H[ds], element: EL[dEl], elementH: EL_H[dEl], yang: ds % 2 === 0 },
    elements: Object.fromEntries(EL.map((e, i) => [e, cnt[i]])), dominant: EL[order[0]], lacking: lacking.map(i => EL[i]),
    strength, year2026, year2027,
  };
}

const AT = { year: "연지(바깥 인연·뿌리)", month: "월지(일터·사회)", day: "일지(가까운 관계·생활)", hour: "시지(앞으로의 계획)" };
const ABOUT = { 합: "손잡는 관계", 충: "흔들어 옮기는 관계", 형: "다듬고 고치는 관계", 해: "서운함이 쌓이기 쉬운 관계", 반합: "힘을 보태는 관계" };
function detail(r) {
  const t = r.tens, c = t.count;
  return [
    `십성 분포(일간 제외): ${GROUP.map((g, i) => `${g} ${c[i]}${!c[i] && t.inner[i] ? "(겉에는 없고 속에 품음)" : ""}`).join(", ")}`,
    `직업의 바탕(월지): ${t.monthGod} · 가장 뚜렷한 힘: ${GROUP[t.main]} · 가까운 관계의 자리(일지): ${t.dayGod} · 태어난 계절: ${t.season}`,
    `2027년이 원국과 맺는 관계: ${[t.stemTie && `일간과 천간 ${t.stemTie}`, ...t.ties.map(x => `${AT[x.at]} ${x.rel}(${ABOUT[x.rel]})`)].filter(Boolean).join(", ") || "부딪히는 글자 없음"}`,
    `2027년 달별 기운(양력, 달 초 절기부터): ${t.months27.slice(0, 11).map(x => `${x.m}월 ${x.god.join("·")}`).join(", ")}`,
    `힘을 쓰기 좋은 달: 일 ${t.best.job.join("·")}월 / 돈 ${t.best.money.join("·")}월 / 관계 ${t.best.love.join("·")}월`,
  ];
}

/* AI 리포트에 넘길 요약 (사람이 읽는 형태) */
function summary(r) {
  if (!r) return "";
  const P = r.pillars, p = x => x ? `${x.hanja}(${x.ko})` : "모름";
  const el = Object.entries(r.elements).map(([k, v]) => `${k}${v}`).join(" ");
  return [
    `사주: 연 ${p(P.year)} · 월 ${p(P.month)} · 일 ${p(P.day)} · 시 ${p(P.hour)}${r.knowTime ? "" : " (태어난 시각 모름)"}`,
    `일간: ${r.dayMaster.hanja}(${r.dayMaster.stem}) — ${r.dayMaster.yang ? "양" : "음"}${r.dayMaster.element}, 일간의 힘 ${r.strength === "강" ? "강한 편(신강)" : "약한 편(신약)"}`,
    `오행 분포: ${el} · 가장 많은 기운 ${r.dominant}${r.lacking.length ? ` · 없는 기운 ${r.lacking.join(", ")}` : ""}`,
    `2026 병오년: 천간 ${r.year2026.stemGod}, 지지 ${r.year2026.branchGod}${r.year2026.clashWithDay ? ", 일지와 충(沖)" : ""}${r.year2026.sameBranchAsYear ? ", 본인 띠의 해" : ""}`,
    `2027 정미년: 천간 ${r.year2027.stemGod}, 지지 ${r.year2027.branchGod}`,
    ...detail(r),
  ].join("\n");
}

/* 별자리: 태양·달 황경(Meeus 간이식, 달 오차 약 0.3°)과 2026~2027년 목성·토성의 자리
 * 목성: 게자리 → 2026-06-30 사자자리 → 2027-07-26 처녀자리 / 토성: 2026-02-14부터 양자리 */
const SIGN = ["양자리", "황소자리", "쌍둥이자리", "게자리", "사자자리", "처녀자리", "천칭자리", "전갈자리", "사수자리", "염소자리", "물병자리", "물고기자리"];
const HOUSE = ["나 자신과 새 출발", "돈과 내가 아끼는 가치", "배움과 말, 가까운 사람", "집과 뿌리, 마음의 안식처", "창작과 사랑, 즐거움", "일하는 방식과 생활 리듬", "파트너와 일대일 관계", "깊은 변화와 함께 나누는 것", "먼 곳과 공부, 넓은 시야", "일과 사회적 자리", "친구와 모임, 앞으로의 계획", "쉼과 정리, 내면"];
function moonLon(jd) {
  const T = (jd - 2451545) / 36525, s = x => Math.sin(rad(x));
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, N = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  return mod(218.3164477 + 481267.88123421 * T + 6.288774 * s(N) + 1.274027 * s(2 * D - N) + .658314 * s(2 * D) + .213618 * s(2 * N) - .185116 * s(M) - .114332 * s(2 * F)
    + .058793 * s(2 * D - 2 * N) + .057066 * s(2 * D - M - N) + .053322 * s(2 * D + N) + .045758 * s(2 * D - M) - .040923 * s(M - N) - .03472 * s(D) - .030383 * s(M + N), 360);
}
function sky(b) {
  if (!b || !+b.y || !+b.m || !+b.d) return null;
  const know = b.h != null && b.h !== "", at = h => jdUT(+b.y, +b.m, +b.d, h - 9 - (know && inDST(+b.y, +b.m, +b.d) ? 1 : 0)), h = know ? +b.h + (+b.mi || 0) / 60 : 12;
  const sg = x => Math.floor(x / 30), sun = sg(sunLon(at(h))), moon = know || sg(moonLon(at(0))) === sg(moonLon(at(24))) ? sg(moonLon(at(h))) : null;   // 시각을 모르고 달이 자리를 옮긴 날이면 말하지 않아요
  const house = p => HOUSE[mod(p - sun, 12)];
  return { sun: SIGN[sun], moon: moon == null ? null : SIGN[moon], jup26a: house(3), jup26b: house(4), jup27b: house(5), saturn: house(0) };
}
const skyText = k => !k ? "" : `태양 ${k.sun}${k.moon ? `, 달 ${k.moon}` : ""} / 2026년 상반기 목성: ${k.jup26a}의 자리 / 2026년 7월~2027년 7월 목성: ${k.jup26b}의 자리 / 2027년 8월부터 목성: ${k.jup27b}의 자리 / 2026~2027년 토성(과제와 단련): ${k.saturn}의 자리`;

const Saju = { sky, skyText, moonLon, calc, summary, tenGod, sunLon, STEM, BRANCH };
if (typeof module !== "undefined" && module.exports) module.exports = Saju;
if (root) root.Saju = Saju;
})(typeof window !== "undefined" ? window : null);
