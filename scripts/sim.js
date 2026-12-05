/* 추천 분포 자가 점검: node scripts/sim.js [N]
 * 무작위 답변·감정 좌표·서사 문장으로 엔진을 돌려 곡 분포를 출력해요. (페이지에서 로드하지 않음) */
const E = require("../engine.js"), SONGS = require("../songs.js");
const N = +process.argv[2] || 2000;
let seed = 12345; const rng = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const pickOf = a => a[Math.floor(rng() * a.length)];
const WORDS = Object.values(E.LEX).flat();
const counts = {}, artistCounts = {}, genre = {}, era = {}, recent = [];
for (let i = 0; i < N; i++) {
  const ans = {}; E.ALL_QUESTIONS.forEach(Q => ans[Q.id] = pickOf(Q.opts).k);
  const story = Array.from({ length: 3 + Math.floor(rng() * 10) }, () => pickOf(WORDS)).join(" 했고 ") + " 그런 한 해였다";
  const P = E.profile({ story, ans, pad: { v: rng(), e: rng() } }, E.QUESTIONS);
  // 실제 운영처럼 최근 30곡을 회피 (절반은 조회 실패 가정)
  const useRecent = rng() < .5;
  const { pick } = E.recommend(P, SONGS, { rng, recent: useRecent ? recent.map(x => x.title) : [], recentArtists: useRecent ? recent.slice(-5).map(x => x.artist) : [] });
  const s = pick.s, id = `${s.title} — ${s.artist}`;
  counts[id] = (counts[id] || 0) + 1; artistCounts[s.artist] = (artistCounts[s.artist] || 0) + 1;
  genre[s.g] = (genre[s.g] || 0) + 1; era[E.eraOf(s.y)] = (era[E.eraOf(s.y)] || 0) + 1;
  recent.push(s); if (recent.length > 30) recent.shift();
  if (i === 0) console.log("sample story text:", E.explain(pick, P, { nick: "test", typeName: "성장 서사", moodName: "평온하고 따뜻한", need: ans.need, soundName: "잔잔한" }));
}
const pct = n => (n / N * 100).toFixed(1) + "%";
const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
console.log(`\n${N} runs · catalog ${SONGS.length} · distinct picked ${sorted.length} (${(sorted.length / SONGS.length * 100).toFixed(0)}% coverage)`);
console.log("top 15:"); sorted.slice(0, 15).forEach(([k, v]) => console.log("  " + pct(v).padStart(6), k));
console.log("max share:", pct(sorted[0][1]), sorted[0][1] / N > .05 ? "  !! > 5%" : "  ok (<= 5%)");
console.log("top artists:", Object.entries(artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${pct(v)}`).join(", "));
console.log("genre:", Object.entries(genre).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v)}`).join(", "));
console.log("era:", Object.entries(era).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v)}`).join(", "));
const never = SONGS.filter(s => !counts[`${s.title} — ${s.artist}`]).map(s => `${s.title}(${s.artist})`);
console.log(`never picked (${never.length}):`, never.join(", "));
