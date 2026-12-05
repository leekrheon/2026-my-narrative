/* 추천 분포 자가 점검: node scripts/sim.js [N]
 * 무작위 회고 답변·감정 좌표·서사 문장으로 엔진을 돌려 곡 분포를 출력하고,
 * 대표 페르소나(상실·성장 등)의 추천 결과를 확인해요. (페이지에서 로드하지 않음) */
const E = require("../engine.js"), SONGS = require("../songs.js");
const N = +process.argv[2] || 2000;
let seed = 12345; const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pickOf = a => a[Math.floor(rng() * a.length)];
const WORDS = Object.values(E.LEX).flat();
const counts = {}, artistCounts = {}, recent = [];
for (let i = 0; i < N; i++) {
  const ans = {}; E.ALL_QUESTIONS.forEach(Q => { if (rng() > .05) ans[Q.id] = pickOf(Q.opts).k; });   // 5% 건너뛰기
  const story = Array.from({ length: 3 + Math.floor(rng() * 10) }, () => pickOf(WORDS)).join(" 했고 ") + " 그런 한 해였다";
  const P = E.profile({ story, ans, pad: { v: rng(), e: rng() } }, E.ALL_QUESTIONS);
  // 실제 운영처럼 최근 30곡을 회피 (절반은 조회 실패 가정)
  const useRecent = rng() < .5;
  const { pick } = E.recommend(P, SONGS, { rng, recent: useRecent ? recent.map(x => x.title) : [], recentArtists: useRecent ? recent.slice(-5).map(x => x.artist) : [] });
  const s = pick.s, id = `${s.title} — ${s.artist}`;
  counts[id] = (counts[id] || 0) + 1; artistCounts[s.artist] = (artistCounts[s.artist] || 0) + 1;
  recent.push(s); if (recent.length > 30) recent.shift();
}
const pct = n => (n / N * 100).toFixed(1) + "%";
const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
console.log(`${N} runs · catalog ${SONGS.length} · distinct picked ${sorted.length} (${(sorted.length / SONGS.length * 100).toFixed(0)}% coverage)`);
console.log("top 10:"); sorted.slice(0, 10).forEach(([k, v]) => console.log("  " + pct(v).padStart(6), k));
console.log("max share:", pct(sorted[0][1]), sorted[0][1] / N > .05 ? "  !! > 5%" : "  ok (<= 5%)");
console.log("top artists:", Object.entries(artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${pct(v)}`).join(", "));
const never = SONGS.filter(s => !counts[`${s.title} — ${s.artist}`]).map(s => `${s.title}(${s.artist})`);
console.log(`never picked (${never.length}):`, never.join(", "));

/* 페르소나 점검: 각 200회 추첨 → 평균 정서가/각성도/깊이 + 최빈 곡 */
const PERSONAS = {
  "상실·위로(stay)": { ans: { scene: "tears", people: "gone", loss: "bond", proud: "unsure", feel: "ache", letgo: "sorry", need: "stay" }, pad: { v: .2, e: .3 },
    story: "올해 할머니를 잃었고 많이 울었다 힘들고 외로웠다" },
  "지침·쉼(stay)": { ans: { scene: "quiet", people: "family", loss: "place", proud: "self", feel: "tired", letgo: "rush", need: "stay" }, pad: { v: .4, e: .2 },
    story: "번아웃이 와서 퇴사하고 천천히 쉬었다 조용한 날들" },
  "성장·자부심(lift)": { ans: { scene: "made", people: "team", loss: "oldme", proud: "start", feel: "full", letgo: "compare", need: "lift" }, pad: { v: .7, e: .7 },
    story: "이직에 도전해서 합격했고 새로운 팀에서 성장했다 뿌듯했다" },
  "성장·오프닝(fire)": { ans: { scene: "made", people: "me", loss: "none", proud: "start", feel: "full", letgo: "worry", need: "fire" }, pad: { v: .75, e: .8 },
    story: "창업을 시작했고 치열하게 달렸다 결국 해냈다" },
  "사랑·따뜻(stay)": { ans: { scene: "with", people: "friend", loss: "none", proud: "care", feel: "warm", letgo: "worry", need: "stay" }, pad: { v: .75, e: .4 },
    story: "친구들과 함께 여행을 다녔고 사랑하는 사람을 만났다 행복했다" },
  "방황·정리(deep)": { ans: { scene: "away", people: "me", loss: "dream", proud: "unsure", feel: "regret", letgo: "regret", need: "deep" }, pad: { v: .4, e: .45 },
    story: "무엇을 해야 할지 모르고 방황했다 고민이 많았다" },
};
console.log("\npersona checks (200 draws each, avg song v/e/d):");
for (const [name, p] of Object.entries(PERSONAS)) {
  const P = E.profile({ story: p.story, ans: p.ans, pad: p.pad }, E.ALL_QUESTIONS);
  const c = {}; let sv = 0, se = 0, sd = 0;
  for (let i = 0; i < 200; i++) { const s = E.recommend(P, SONGS, { rng }).pick.s; sv += s.v; se += s.e; sd += s.d; c[`${s.title}(${s.artist})`] = (c[`${s.title}(${s.artist})`] || 0) + 1; }
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k).join(", ");
  console.log(`  ${name.padEnd(16)} tgt v${P.tgt.v.toFixed(2)} e${P.tgt.e.toFixed(2)} d${P.depth.toFixed(2)} → songs v${(sv / 200).toFixed(2)} e${(se / 200).toFixed(2)} d${(sd / 200).toFixed(2)} | ${top}`);
  if (name.startsWith("상실")) console.log("    why:", E.explain(E.recommend(P, SONGS, { deterministic: true }).pick, P, { nick: "test" }));
  if (name.startsWith("성장·자부심")) console.log("    why:", E.explain(E.recommend(P, SONGS, { deterministic: true }).pick, P, { nick: "test" }));
}
