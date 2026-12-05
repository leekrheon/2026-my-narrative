/* 2026 My Narrative — 처방곡 데이터
 * v = valence(정서가, 0 슬픔 ~ 1 기쁨), e = energy(각성도, 0 차분 ~ 1 격렬)
 *   → Russell(1980) 정서 원형모형 좌표. 값은 곡 분위기에 대한 큐레이터 추정치예요. 실제 운영 전 기획팀이 검수해 주세요.
 * d = depth(깊이감, Greenberg et al. 2016의 Arousal-Valence-Depth 중 Depth)
 * m = MUSIC 모형(Rentfrow, Goldberg & Levitin 2011) 주 차원
 *   M=Mellow(잔잔) U=Unpretentious(담백) S=Sophisticated(섬세) I=Intense(강렬) C=Contemporary(트렌디)
 * t = 어울리는 서사 테마(McAdams & McLean 2013): agency 주체성, communion 연결, redemption 구원, contamination 상실, explore 탐색, rest 쉼
 */
window.SONGS = [
  { title: "밤편지", artist: "아이유", v: .45, e: .2, d: .7, m: "M", t: ["communion", "rest"], uri: "" },
  { title: "Love wins all", artist: "아이유", v: .35, e: .4, d: .85, m: "S", t: ["communion", "redemption"], uri: "" },
  { title: "EVERYTHING", artist: "검정치마", v: .55, e: .45, d: .7, m: "M", t: ["communion"], uri: "" },
  { title: "주저하는 연인들을 위해", artist: "잔나비", v: .5, e: .4, d: .6, m: "U", t: ["communion", "explore"], uri: "" },
  { title: "TOMBOY", artist: "혁오", v: .4, e: .55, d: .75, m: "S", t: ["agency", "explore"], uri: "" },
  { title: "한 페이지가 될 수 있게", artist: "DAY6", v: .8, e: .85, d: .4, m: "C", t: ["communion", "agency"], uri: "" },
  { title: "행복했던 날들이었다", artist: "DAY6", v: .4, e: .75, d: .55, m: "C", t: ["contamination", "communion"], uri: "" },
  { title: "그건 니 생각이고", artist: "장기하와 얼굴들", v: .7, e: .7, d: .4, m: "U", t: ["agency"], uri: "" },
  { title: "난춘", artist: "새소년", v: .4, e: .5, d: .8, m: "S", t: ["explore", "contamination"], uri: "" },
  { title: "Square (2017)", artist: "백예린", v: .6, e: .45, d: .6, m: "M", t: ["communion", "explore"], uri: "" },
  { title: "바람이 분다", artist: "이소라", v: .15, e: .2, d: .95, m: "S", t: ["contamination"], uri: "" },
  { title: "기억을 걷는 시간", artist: "넬", v: .2, e: .45, d: .85, m: "I", t: ["contamination"], uri: "" },
  { title: "스물다섯, 스물하나", artist: "자우림", v: .35, e: .5, d: .8, m: "U", t: ["contamination", "explore"], uri: "" },
  { title: "서른 즈음에", artist: "김광석", v: .3, e: .25, d: .9, m: "U", t: ["explore", "contamination"], uri: "" },
  { title: "개화", artist: "LUCY", v: .85, e: .8, d: .45, m: "C", t: ["redemption", "agency"], uri: "" },
  { title: "Ditto", artist: "NewJeans", v: .45, e: .55, d: .55, m: "C", t: ["communion", "explore"], uri: "" },
  { title: "손오공", artist: "SEVENTEEN", v: .75, e: .95, d: .3, m: "I", t: ["agency"], uri: "" },
  { title: "잊어버리지마", artist: "Crush", v: .45, e: .45, d: .55, m: "C", t: ["communion"], uri: "" },
  { title: "파노라마", artist: "이찬혁", v: .75, e: .85, d: .6, m: "C", t: ["redemption", "explore"], uri: "" },
  { title: "사건의 지평선", artist: "윤하", v: .55, e: .7, d: .7, m: "C", t: ["redemption", "contamination"], uri: "" },
  { title: "별 보러 가자", artist: "적재", v: .6, e: .3, d: .5, m: "M", t: ["communion", "rest"], uri: "" },
  { title: "시퍼런 봄", artist: "쏜애플", v: .35, e: .8, d: .8, m: "I", t: ["contamination", "agency"], uri: "" },
  { title: "NO PAIN", artist: "실리카겔", v: .55, e: .85, d: .65, m: "I", t: ["redemption", "agency"], uri: "" },
  { title: "입춘", artist: "한로로", v: .55, e: .55, d: .7, m: "U", t: ["redemption", "explore"], uri: "" },
  { title: "Fix You", artist: "Coldplay", v: .3, e: .45, d: .8, m: "M", t: ["redemption", "communion"], uri: "" },
  { title: "Dog Days Are Over", artist: "Florence + The Machine", v: .75, e: .85, d: .6, m: "I", t: ["redemption"], uri: "" },
  { title: "Holocene", artist: "Bon Iver", v: .3, e: .25, d: .95, m: "S", t: ["explore", "rest"], uri: "" },
  { title: "Pink + White", artist: "Frank Ocean", v: .6, e: .45, d: .75, m: "C", t: ["communion", "rest"], uri: "" },
  { title: "Everything In Its Right Place", artist: "Radiohead", v: .3, e: .4, d: .9, m: "S", t: ["explore"], uri: "" },
  { title: "Motion Sickness", artist: "Phoebe Bridgers", v: .4, e: .6, d: .75, m: "U", t: ["contamination", "agency"], uri: "" },
  { title: "Get Lucky", artist: "Daft Punk", v: .9, e: .75, d: .3, m: "C", t: ["communion"], uri: "" },
  { title: "Clair de lune", artist: "Claude Debussy", v: .4, e: .1, d: .95, m: "S", t: ["rest", "explore"], uri: "" },
  { title: "Don't Stop Me Now", artist: "Queen", v: .95, e: .9, d: .3, m: "I", t: ["agency"], uri: "" },
  { title: "Somebody Else", artist: "The 1975", v: .3, e: .5, d: .7, m: "C", t: ["contamination"], uri: "" },
  { title: "Wake Up", artist: "Arcade Fire", v: .55, e: .85, d: .75, m: "I", t: ["agency", "redemption"], uri: "" },
  { title: "Merry Christmas Mr. Lawrence", artist: "Ryuichi Sakamoto", v: .4, e: .3, d: .95, m: "S", t: ["rest", "communion"], uri: "" },
  { title: "Space Song", artist: "Beach House", v: .35, e: .35, d: .85, m: "M", t: ["explore", "rest"], uri: "" },
  { title: "Here Comes The Sun", artist: "The Beatles", v: .85, e: .5, d: .5, m: "U", t: ["redemption", "rest"], uri: "" },
];
