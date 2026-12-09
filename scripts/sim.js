/* 추천 분포 자가 점검: node scripts/sim.js [N]
 * 무작위 문항 답(복수 선택은 1~3개)·감정 좌표·서사 글로 엔진을 돌려 곡 분포를 출력하고,
 * 장르 취향 반영률과 페르소나별 추천 결과를 확인해요. (페이지에서 로드되지 않음) */
const E = require("../engine.js"), SONGS = require("../songs.js");
const N = +process.argv[2] || 2000;
let seed = 12345; const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pickOf = a => a[Math.floor(rng() * a.length)];
const pickN = (a, n) => { const c = a.slice(), out = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(rng() * c.length), 1)[0]); return out; };
const WORDS = Object.values(E.LEX).flat();
const GENRE_Q = E.STEPS.find(s => s.id === "genre");
function randomAns(genreMode) {
  const ans = {};
  E.QUESTIONS.forEach(Q => { if (rng() < .05) return;   // 5% 건너뛰기
    ans[Q.id] = Q.type === "multi" ? pickN(Q.opts, 1 + Math.floor(rng() * Q.max)).map(o => o.k) : pickOf(Q.opts).k; });
  if (genreMode) ans.genre = genreMode;
  else { const r = rng(); ans.genre = r < .2 ? ["any"] : pickN(GENRE_Q.opts.filter(o => !o.only), 1 + Math.floor(rng() * 3)).map(o => o.k); }
  return ans;
}
const randomStory = () => rng() < .4 ? "" : Array.from({ length: 2 + Math.floor(rng() * 10) }, () => pickOf(WORDS)).join(" 했고 ") + " 그런 한 해였다";
const padR = () => { const y = rng(); return { e: rng(), v: 1 - y, d: y }; };
const inG = (s, k) => E.songTags(s).some(t => E.GENRE_TAGS[k].includes(t));

const counts = {}, artistCounts = {}, recent = [];
for (let i = 0; i < N; i++) {
  const P = E.profile({ story: randomStory(), ans: randomAns(), pad: padR() });
  const useRecent = rng() < .5;   // 실제 운영처럼 최근 30곡 회피 (절반은 조회 실패 가정)
  const { pick } = E.recommend(P, SONGS, { rng, recent: useRecent ? recent.map(x => x.title) : [], recentArtists: useRecent ? recent.slice(-5).map(x => x.artist) : [] });
  const s = pick.s, id = `${s.title} — ${s.artist}`;
  counts[id] = (counts[id] || 0) + 1; artistCounts[s.artist] = (artistCounts[s.artist] || 0) + 1;
  recent.push(s); if (recent.length > 30) recent.shift();
}
const pct = (n, d = N) => (n / d * 100).toFixed(1) + "%";
const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
console.log(`${N} runs · catalog ${SONGS.length} · distinct picked ${sorted.length} (${(sorted.length / SONGS.length * 100).toFixed(0)}% coverage)`);
console.log("top 10:"); sorted.slice(0, 10).forEach(([k, v]) => console.log("  " + pct(v).padStart(6), k));
console.log("max share:", pct(sorted[0][1]), sorted[0][1] / N > .05 ? "  !! > 5%" : "  ok (<= 5%)");
console.log("top artists:", Object.entries(artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${pct(v)}`).join(", "));
const never = SONGS.filter(s => !counts[`${s.title} — ${s.artist}`]).map(s => `${s.title}(${s.artist})`);
console.log(`never picked (${never.length}):`, never.slice(0, 40).join(", "));

/* 장르 하나만 골랐을 때, 그 장르 곡이 뽑히는 비율 (목표 ≥ 50%) */
console.log("\nsingle-genre hit rate (400 draws each):");
const gr = [];
for (const k of Object.keys(E.GENRE_TAGS)) {
  let hit = 0; const M = 400;
  for (let i = 0; i < M; i++) { const P = E.profile({ story: randomStory(), ans: randomAns([k]), pad: padR() }); if (inG(E.recommend(P, SONGS, { rng }).pick.s, k)) hit++; }
  gr.push(`${k} ${pct(hit, M)}${hit / M < .5 ? " !!" : ""}`);
}
console.log("  " + gr.join(" · "));

/* 페르소나 점검: 각 200번 추첨 → 평균 곡 정서가/각성도/깊이 + 역할 + 최빈 곡 */
const PERSONAS = {
  "외로움·불안 → 안아주기": { ans: { prologue: "lost", storyline: "search", theme: ["parting", "wander"], emotion: ["lonely", "anxious", "stuck"], next: "self", genre: ["any"] }, pad: { e: .3, v: .25, d: .75 },
    story: "올해 혼자라는 생각에 많이 울었고 불안했다" },
  "그리움·이별 (다음챕터=꿈)": { ans: { prologue: "plain", storyline: "rise", theme: ["parting"], emotion: ["miss", "lonely"], next: "dream", genre: ["ballad"] }, pad: { e: .35, v: .3, d: .7 }, story: "" },
  "성취·설렘 → 끌어올리기": { ans: { prologue: "run", storyline: "steady", theme: ["achieve", "challenge", "growth"], emotion: ["proud", "flutter"], next: "dream", genre: ["kpop"] }, pad: { e: .8, v: .75, d: .25 },
    story: "이직에 도전해서 합격했고 새로운 팀에서 성장했다 뿌듯했다" },
  "사랑·행복 (다음챕터=사람)": { ans: { prologue: "hope", storyline: "chance", theme: ["love", "bond"], emotion: ["happy", "thanks"], next: "people", genre: ["pop", "rnb"] }, pad: { e: .5, v: .8, d: .3 }, story: "" },
  "쉼·평온 (다음챕터=여유)": { ans: { prologue: "calm", storyline: "solid", theme: ["rest"], emotion: ["peace"], next: "ease", genre: ["jazz", "classical"] }, pad: { e: .2, v: .6, d: .4 }, story: "" },
  "방황·막막 (자유롭게)": { ans: { prologue: "lost", storyline: "search", theme: ["wander", "discover"], emotion: ["stuck", "regret"], next: "free", genre: ["indie"] }, pad: { e: .45, v: .4, d: .6 }, story: "" },
};
console.log("\npersona checks (200 draws each, avg song v/e/d):");
for (const [name, p] of Object.entries(PERSONAS)) {
  const P = E.profile({ story: p.story, ans: p.ans, pad: p.pad });
  const c = {}; let sv = 0, se = 0, sd = 0;
  for (let i = 0; i < 200; i++) { const s = E.recommend(P, SONGS, { rng }).pick.s; sv += s.v; se += s.e; sd += s.d; c[`${s.title}(${s.artist})`] = (c[`${s.title}(${s.artist})`] || 0) + 1; }
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k).join(", ");
  console.log(`  ${name} [role ${P.need}] tgt v${P.tgt.v.toFixed(2)} e${P.tgt.e.toFixed(2)} d${P.depth.toFixed(2)} → songs v${(sv / 200).toFixed(2)} e${(se / 200).toFixed(2)} d${(sd / 200).toFixed(2)}\n    ${top}`);
  console.log("    why:", E.explain(E.recommend(P, SONGS, { deterministic: true }).pick, P, { nick: "test" }));
}

/* 여덟 유형: 유형별 점수의 평균·편차(engine.js 의 KIND_NORM 에 넣는 값)와 분포 (목표: 각 8~17%) */
const runs = Array.from({ length: 20000 }, () => ({ ans: randomAns(), pad: padR(), story: randomStory() }));
const norm = Object.fromEntries(E.KINDS.map(k => { const v = runs.map(r => E.kindScores(r)[k]), m = v.reduce((a, b) => a + b, 0) / v.length;
  return [k, [+m.toFixed(2), +Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length).toFixed(2)]]; }));
console.log("\nKIND_NORM =", JSON.stringify(norm));
const dist = {}; runs.forEach(r => { const k = E.kindOf(r); dist[k] = (dist[k] || 0) + 1; });
console.log("kinds:", E.KINDS.map(k => `${k} ${pct(dist[k] || 0, runs.length)}`).join(" · "));
console.log("personas:", Object.entries(PERSONAS).map(([n, p]) => `${n} → ${E.kindOf(p)}`).join("\n          "));
