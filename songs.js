/* 2026 My Narrative — 처방곡 데이터
 * 어두운 조명과 좋은 스피커로 '감상'하는 자리라 차분하고 깊은 곡만 담아요 (e 는 .6 이하, 6분 안팎까지). 밝고 신나는 곡은 넣지 말아 주세요.
 * v = valence(정서가, 0 슬픔 ~ 1 기쁨), e = energy(각성도, 0 차분 ~ 1 격렬)
 *   → Russell(1980) 정서 원형모형 좌표. 값은 곡 분위기에 대한 큐레이터 추정치예요. 실제 운영 전 기획팀이 검수해 주세요.
 * d = depth(깊이감, Greenberg et al. 2016의 Arousal-Valence-Depth 중 Depth)
 * m = MUSIC 모형(Rentfrow, Goldberg & Levitin 2011) 주 차원
 *   M=Mellow(잔잔) U=Unpretentious(담백) S=Sophisticated(섬세) I=Intense(강렬) C=Contemporary(트렌디)
 * t = 어울리는 서사 테마(McAdams & McLean 2013): agency 주체성, communion 연결, redemption 구원, contamination 상실, explore 탐색, rest 쉼
 * g = 장르 태그, "/"로 여러 개: pop, kpop, rnb, soul, hiphop, indie(해외), kindie(국내 인디), band, rock, jazz, electronic,
 *     ballad(발라드·가요), classical, ost, retro(트로트·시티팝·옛 가요). 설문 Q8 장르 선택지와의 대응은 engine.js GENRE_TAGS
 * y = 발매 연도
 * uri = Spotify URI (비워두면 화면에서 제목+아티스트로 검색)
 */
(function () {
const S = (title, artist, y, g, m, v, e, d, t) => ({ title, artist, y, g, m, v, e, d, t, uri: "" });
const SONGS = [
  /* ── 기존 큐레이션 ── */
  S("밤편지", "아이유", 2017, "ballad", "M", .45, .2, .7, ["communion", "rest"]),
  S("Love wins all", "아이유", 2024, "ballad", "S", .35, .4, .85, ["communion", "redemption"]),
  S("EVERYTHING", "검정치마", 2017, "kindie/band", "M", .55, .45, .7, ["communion"]),
  S("주저하는 연인들을 위해", "잔나비", 2019, "kindie/band", "U", .5, .4, .6, ["communion", "explore"]),
  S("난춘", "새소년", 2016, "kindie/band", "S", .4, .5, .8, ["explore", "contamination"]),
  S("Square (2017)", "백예린", 2017, "rnb", "M", .6, .45, .6, ["communion", "explore"]),
  S("바람이 분다", "이소라", 2004, "ballad", "S", .15, .2, .95, ["contamination"]),
  S("기억을 걷는 시간", "넬", 2008, "rock", "I", .2, .45, .85, ["contamination"]),
  S("스물다섯, 스물하나", "자우림", 2013, "rock", "U", .35, .5, .8, ["contamination", "explore"]),
  S("서른 즈음에", "김광석", 1994, "ballad", "U", .3, .25, .9, ["explore", "contamination"]),
  S("Ditto", "NewJeans", 2022, "kpop", "C", .45, .55, .55, ["communion", "explore"]),
  S("잊어버리지마", "Crush", 2016, "rnb", "C", .45, .45, .55, ["communion"]),
  S("별 보러 가자", "적재", 2017, "ballad", "M", .6, .3, .5, ["communion", "rest"]),
  S("입춘", "한로로", 2022, "kindie", "U", .55, .55, .7, ["redemption", "explore"]),
  S("Fix You", "Coldplay", 2005, "indie", "M", .3, .45, .8, ["redemption", "communion"]),
  S("Holocene", "Bon Iver", 2011, "indie", "S", .3, .25, .95, ["explore", "rest"]),
  S("Pink + White", "Frank Ocean", 2016, "rnb", "C", .6, .45, .75, ["communion", "rest"]),
  S("Everything In Its Right Place", "Radiohead", 2000, "indie", "S", .3, .4, .9, ["explore"]),
  S("Motion Sickness", "Phoebe Bridgers", 2017, "indie", "U", .4, .6, .75, ["contamination", "agency"]),
  S("Clair de lune", "Claude Debussy", 1905, "classical", "S", .4, .1, .95, ["rest", "explore"]),
  S("Somebody Else", "The 1975", 2016, "indie", "C", .3, .5, .7, ["contamination"]),
  S("Merry Christmas Mr. Lawrence", "Ryuichi Sakamoto", 1983, "ost/classical", "S", .4, .3, .95, ["rest", "communion"]),
  S("Space Song", "Beach House", 2015, "indie", "M", .35, .35, .85, ["explore", "rest"]),
  S("Here Comes The Sun", "The Beatles", 1969, "rock", "U", .85, .5, .5, ["redemption", "rest"]),

  /* ── K-pop ── */
  S("Love poem", "아이유", 2019, "ballad", "M", .45, .35, .85, ["communion", "redemption"]),
  S("너의 의미", "아이유", 2014, "ballad", "U", .6, .3, .6, ["communion", "rest"]),
  S("봄날", "BTS", 2017, "kpop", "C", .3, .5, .85, ["contamination", "communion"]),
  S("Life Goes On", "BTS", 2020, "kpop", "C", .5, .4, .7, ["redemption", "rest"]),
  S("봄여름가을겨울 (Still Life)", "BIGBANG", 2022, "kpop", "C", .45, .45, .8, ["contamination", "redemption"]),
  S("어떻게 이별까지 사랑하겠어, 널 사랑하는 거지", "AKMU", 2019, "ballad", "U", .25, .4, .85, ["contamination", "communion"]),
  S("사계 (Four Seasons)", "태연", 2019, "ballad", "C", .3, .45, .75, ["contamination", "communion"]),
  S("예뻤어", "DAY6", 2017, "rock", "U", .3, .55, .7, ["contamination", "communion"]),
  S("하루의 끝", "종현", 2015, "ballad", "M", .45, .3, .8, ["rest", "redemption"]),
  S("한숨", "이하이", 2016, "ballad", "M", .35, .25, .85, ["redemption", "rest"]),

  /* ── 국내 인디·밴드·록 ── */
  S("위잉위잉", "혁오", 2014, "kindie/band", "U", .5, .6, .6, ["explore", "rest"]),
  S("뜨거운 여름밤은 가고 남은 건 볼품없지만", "잔나비", 2019, "kindie/band", "U", .5, .45, .75, ["contamination", "redemption"]),
  S("Antifreeze", "검정치마", 2008, "kindie/band", "U", .6, .55, .65, ["communion"]),
  S("사랑하게 될 거야", "한로로", 2023, "kindie", "U", .65, .5, .65, ["redemption", "communion"]),
  S("좋은 밤 좋은 꿈", "너드커넥션", 2019, "kindie/band", "M", .55, .4, .7, ["rest", "communion"]),
  S("명동콜링", "카더가든", 2018, "kindie", "M", .35, .45, .8, ["contamination", "explore"]),
  S("seasons", "wave to earth", 2023, "kindie/band", "M", .5, .35, .7, ["rest", "communion"]),
  S("수고했어, 오늘도", "옥상달빛", 2011, "kindie", "U", .65, .3, .55, ["rest", "redemption"]),
  S("숲", "최유리", 2021, "kindie", "M", .35, .3, .85, ["explore", "rest"]),
  S("가장 보통의 존재", "언니네 이발관", 2008, "kindie/band", "S", .25, .4, .9, ["explore", "contamination"]),
  S("앵콜요청금지", "브로콜리너마저", 2007, "kindie/band", "U", .35, .5, .7, ["contamination"]),
  S("고등어", "루시드폴", 2009, "kindie", "M", .45, .2, .8, ["communion", "rest"]),
  S("도망가자", "선우정아", 2019, "kindie", "M", .4, .3, .85, ["communion", "rest"]),
  S("날아라 병아리", "N.EX.T", 1994, "rock", "S", .2, .4, .9, ["contamination", "communion"]),
  S("Never Ending Story", "부활", 2002, "rock", "M", .35, .5, .8, ["contamination", "communion"]),

  /* ── 발라드·가요 ── */
  S("야생화", "박효신", 2014, "ballad", "S", .35, .45, .9, ["redemption", "contamination"]),
  S("눈의 꽃", "박효신", 2004, "ost", "M", .45, .4, .75, ["communion"]),
  S("걱정말아요 그대", "이적", 2015, "ballad", "U", .55, .35, .8, ["agency", "redemption"]),
  S("다행이다", "이적", 2007, "ballad", "M", .6, .25, .75, ["communion", "redemption"]),
  S("달팽이", "패닉", 1995, "ballad", "S", .35, .3, .85, ["explore", "rest"]),
  S("모든 날, 모든 순간", "폴킴", 2018, "ost", "M", .65, .35, .6, ["communion"]),
  S("눈사람", "정승환", 2017, "ballad", "M", .3, .25, .8, ["communion", "contamination"]),
  S("좋은 사람", "토이", 2001, "ballad", "U", .35, .35, .75, ["communion", "contamination"]),
  S("기억의 습작", "전람회", 1994, "ballad", "S", .35, .35, .85, ["contamination"]),
  S("꿈에", "박정현", 2002, "ballad", "S", .2, .4, .9, ["contamination"]),
  S("광화문 연가", "이문세", 1988, "ballad", "M", .45, .3, .85, ["communion", "rest"]),
  S("옛사랑", "이문세", 1991, "ballad", "M", .3, .2, .9, ["contamination", "rest"]),
  S("사랑하기 때문에", "유재하", 1987, "ballad", "S", .35, .3, .9, ["communion"]),
  S("거리에서", "김광석", 1990, "ballad", "U", .25, .3, .85, ["contamination"]),
  S("모래 알갱이", "임영웅", 2023, "ballad", "M", .6, .25, .7, ["rest", "communion"]),
  S("길", "god", 2001, "ballad", "U", .4, .4, .9, ["explore"]),

  /* ── 힙합·R&B ── */
  S("우산", "에픽하이", 2008, "hiphop", "M", .25, .35, .8, ["contamination"]),
  S("instagram", "DEAN", 2017, "rnb", "C", .3, .45, .8, ["contamination", "explore"]),
  S("비도 오고 그래서", "헤이즈", 2016, "rnb", "C", .35, .45, .6, ["contamination"]),
  S("양화대교", "자이언티", 2014, "rnb", "M", .45, .35, .85, ["communion", "redemption"]),
  S("꺼내 먹어요", "자이언티", 2015, "rnb", "M", .65, .4, .6, ["rest", "redemption"]),
  S("Beautiful", "Crush", 2017, "ost/rnb", "M", .65, .4, .6, ["communion"]),
  S("Bye bye my blue", "백예린", 2019, "jazz/rnb", "M", .45, .3, .75, ["contamination", "rest"]),
  S("Best Part", "Daniel Caesar", 2017, "rnb", "M", .7, .3, .65, ["communion", "rest"]),
  S("Good Days", "SZA", 2020, "rnb", "M", .55, .35, .75, ["redemption", "rest"]),

  /* ── 트로트·시티팝·옛 가요 ── */
  S("춘천가는 기차", "김현철", 1989, "retro", "M", .55, .35, .65, ["explore", "rest"]),
  S("真夜中のドア〜stay with me", "Miki Matsubara", 1979, "retro", "C", .5, .65, .55, ["contamination", "communion"]),

  /* ── OST ── */
  S("너의 모든 순간", "성시경", 2014, "ost", "M", .55, .3, .75, ["communion"]),
  S("희재", "성시경", 2003, "ost", "M", .25, .3, .85, ["contamination"]),
  S("첫눈처럼 너에게 가겠다", "에일리", 2017, "ost", "M", .45, .45, .75, ["communion"]),
  S("소녀", "오혁", 2015, "ost", "M", .45, .25, .8, ["communion", "rest"]),
  S("봄날은 간다", "김윤아", 2001, "ost", "S", .3, .3, .9, ["contamination"]),
  S("City of Stars", "Ryan Gosling & Emma Stone", 2016, "ost", "S", .55, .3, .75, ["communion", "explore"]),
  S("Married Life", "Michael Giacchino", 2009, "ost", "S", .55, .3, .9, ["communion", "contamination"]),
  S("Cornfield Chase", "Hans Zimmer", 2014, "ost", "S", .45, .55, .95, ["agency", "explore"]),
  S("Time", "Hans Zimmer", 2010, "ost", "S", .35, .55, .95, ["redemption", "explore"]),
  S("人生のメリーゴーランド", "Joe Hisaishi", 2004, "ost", "S", .5, .4, .85, ["explore", "communion"]),
  S("なんでもないや", "RADWIMPS", 2016, "ost", "M", .45, .4, .85, ["communion", "explore"]),

  /* ── 재즈·어쿠스틱·클래식 ── */
  S("What A Wonderful World", "Louis Armstrong", 1967, "jazz", "M", .8, .2, .75, ["rest", "redemption"]),
  S("Fly Me To The Moon", "Frank Sinatra", 1964, "jazz", "M", .8, .5, .4, ["communion"]),
  S("My Funny Valentine", "Chet Baker", 1954, "jazz", "S", .35, .15, .85, ["communion", "rest"]),
  S("Don't Know Why", "Norah Jones", 2002, "jazz", "M", .45, .25, .65, ["rest", "contamination"]),
  S("Nuvole Bianche", "Ludovico Einaudi", 2004, "classical", "S", .4, .3, .9, ["rest", "explore"]),
  S("River Flows in You", "Yiruma", 2001, "classical", "M", .5, .3, .7, ["rest", "communion"]),
  S("Gymnopédie No.1", "Erik Satie", 1888, "classical", "S", .35, .05, .9, ["rest"]),
  S("Close To You", "Carpenters", 1970, "pop", "M", .75, .3, .4, ["communion"]),
  S("Bridge Over Troubled Water", "Simon & Garfunkel", 1970, "pop", "M", .45, .3, .9, ["communion", "redemption"]),

  /* ── 해외 팝 ── */
  S("drivers license", "Olivia Rodrigo", 2021, "pop", "C", .15, .4, .8, ["contamination"]),
  S("Die With A Smile", "Lady Gaga & Bruno Mars", 2024, "pop", "M", .55, .45, .7, ["communion"]),
  S("BIRDS OF A FEATHER", "Billie Eilish", 2024, "pop", "C", .7, .55, .55, ["communion"]),
  S("What Was I Made For?", "Billie Eilish", 2023, "ost", "S", .2, .2, .95, ["explore", "contamination"]),
  S("ocean eyes", "Billie Eilish", 2016, "pop", "S", .35, .3, .75, ["communion"]),
  S("Someone Like You", "Adele", 2011, "pop/soul", "M", .15, .3, .9, ["contamination"]),
  S("Paris in the Rain", "Lauv", 2017, "pop", "C", .7, .45, .45, ["communion", "explore"]),
  S("Lemon", "米津玄師", 2018, "pop", "C", .3, .6, .85, ["contamination", "communion"]),
  S("死ぬのがいいわ", "藤井 風", 2020, "pop", "C", .4, .55, .7, ["communion", "contamination"]),

  /* ── 해외 록·인디 (70s~) ── */
  S("Dreams", "Fleetwood Mac", 1977, "rock", "M", .45, .45, .7, ["contamination", "rest"]),
  S("Imagine", "John Lennon", 1971, "pop", "M", .55, .2, .9, ["explore", "communion"]),
  S("Your Song", "Elton John", 1970, "pop", "M", .75, .3, .6, ["communion"]),
  S("Creep", "Radiohead", 1992, "rock", "I", .15, .6, .8, ["contamination"]),
  S("Yellow", "Coldplay", 2000, "rock", "U", .65, .55, .6, ["communion"]),
  S("Somewhere Only We Know", "Keane", 2004, "rock", "M", .5, .5, .75, ["agency", "communion"]),
  S("Video Games", "Lana Del Rey", 2011, "indie", "S", .25, .2, .85, ["communion", "contamination"]),
  S("Apocalypse", "Cigarettes After Sex", 2017, "indie", "M", .35, .2, .8, ["communion", "rest"]),

  /* ── R&B ── */
  S("Redbone", "Childish Gambino", 2016, "rnb/soul", "S", .45, .45, .7, ["communion", "contamination"]),
  S("Thinking Bout You", "Frank Ocean", 2012, "rnb", "M", .35, .3, .8, ["communion", "contamination"]),
  S("D (Half Moon)", "DEAN", 2016, "rnb", "C", .55, .5, .55, ["communion"]),

  /* ── 소울 ── */
  S("Stand By Me", "Ben E. King", 1961, "soul", "M", .6, .4, .65, ["communion"]),
  S("A Change Is Gonna Come", "Sam Cooke", 1964, "soul", "S", .35, .3, .95, ["redemption", "contamination"]),
  S("Ain't No Sunshine", "Bill Withers", 1971, "soul", "M", .2, .3, .8, ["contamination"]),
  S("Let's Stay Together", "Al Green", 1971, "soul", "M", .75, .4, .5, ["communion"]),
  S("Feeling Good", "Nina Simone", 1965, "jazz/soul", "I", .7, .5, .75, ["redemption", "agency"]),

  /* ── 힙합 ── */
  S("시차 (We Are)", "우원재", 2017, "hiphop", "M", .4, .55, .75, ["explore", "contamination"]),

  /* ── 재즈 ── */
  S("Take Five", "The Dave Brubeck Quartet", 1959, "jazz", "S", .6, .5, .7, ["agency", "explore"]),
  S("The Girl from Ipanema", "Stan Getz & João Gilberto", 1964, "jazz", "M", .7, .35, .5, ["rest"]),
  S("Christmas Time Is Here", "Vince Guaraldi Trio", 1965, "jazz", "M", .55, .15, .75, ["rest", "communion"]),
  S("Misty", "Erroll Garner", 1954, "jazz", "M", .5, .2, .8, ["communion", "rest"]),

  /* ── 클래식 ── */
  S("Canon in D", "Johann Pachelbel", 1680, "classical", "M", .65, .3, .7, ["communion", "redemption"]),
  S("Air on the G String", "J.S. Bach", 1730, "classical", "S", .5, .15, .9, ["rest"]),
  S("Moonlight Sonata", "Ludwig van Beethoven", 1801, "classical", "S", .2, .15, .95, ["contamination", "rest"]),
  S("Nocturne Op.9 No.2", "Frédéric Chopin", 1832, "classical", "M", .5, .2, .85, ["communion", "rest"]),
  S("Comptine d'un autre été, l'après-midi", "Yann Tiersen", 2001, "ost/classical", "S", .4, .45, .85, ["explore", "contamination"]),
  S("Experience", "Ludovico Einaudi", 2013, "classical", "S", .55, .55, .85, ["agency", "redemption"]),

  /* ── 감상곡 · 국내 인디 ── */
  S("0310", "백예린", 2019, "kindie/rnb", "M", .4, .35, .8, ["contamination", "communion"]),
  S("그건 아마 우리의 잘못은 아닐 거야", "백예린", 2015, "kindie/rnb", "M", .35, .35, .8, ["contamination", "redemption"]),
  S("긴 꿈", "새소년", 2017, "kindie/band", "S", .45, .45, .75, ["explore", "rest"]),
  S("가을밤에 든 생각", "잔나비", 2020, "kindie/band", "M", .45, .3, .8, ["contamination", "communion"]),
  S("꿈과 책과 힘과 벽", "잔나비", 2019, "kindie/band", "S", .4, .35, .85, ["redemption", "agency"]),
  S("나랑 아니면", "검정치마", 2016, "kindie/band", "M", .55, .35, .65, ["communion"]),
  S("기다린 만큼, 더", "검정치마", 2016, "kindie/band", "S", .4, .4, .75, ["communion", "contamination"]),
  S("공드리", "혁오", 2015, "kindie/band", "M", .5, .35, .7, ["agency", "rest"]),
  S("나무", "카더가든", 2019, "kindie", "M", .5, .35, .75, ["agency", "communion"]),
  S("bad", "wave to earth", 2023, "kindie/band", "M", .45, .4, .65, ["communion", "explore"]),
  S("Grace", "ADOY", 2017, "kindie/electronic", "C", .6, .5, .55, ["explore", "rest"]),
  S("Wonder", "ADOY", 2018, "kindie/electronic", "C", .6, .5, .55, ["explore", "communion"]),
  S("모두 주세요", "신해경", 2017, "kindie", "S", .45, .5, .75, ["communion", "explore"]),
  S("수잔", "김사월", 2015, "kindie", "S", .3, .2, .85, ["contamination", "communion"]),
  S("동그라미", "최유리", 2020, "kindie", "M", .4, .25, .8, ["redemption", "rest"]),
  S("나랑 같이 걸을래", "적재", 2020, "kindie/ost", "M", .6, .35, .6, ["communion", "rest"]),
  S("백야", "짙은", 2011, "kindie", "S", .4, .45, .85, ["explore", "redemption"]),
  S("새벽녘", "에피톤 프로젝트", 2012, "kindie", "S", .35, .35, .8, ["contamination", "rest"]),
  S("yours", "데이먼스 이어", 2018, "kindie", "M", .4, .25, .75, ["communion"]),
  S("Track 9", "이소라", 2008, "ballad", "S", .3, .25, .95, ["redemption", "agency"]),
  S("Going Home", "김윤아", 2010, "ballad", "M", .4, .25, .9, ["redemption", "communion"]),
  S("무릎", "아이유", 2015, "ballad", "M", .4, .15, .85, ["rest", "communion"]),
  S("마음", "아이유", 2015, "ballad", "M", .5, .2, .75, ["communion", "rest"]),
  S("그렇게 살아가는 것", "허회경", 2022, "kindie", "M", .4, .25, .85, ["redemption", "agency"]),

  /* ── 감상곡 · K-Pop 중 감상곡 ── */
  S("7월 7일", "Red Velvet", 2016, "kpop/ballad", "S", .3, .35, .75, ["contamination", "communion"]),
  S("Goodbye Summer", "f(x)", 2013, "kpop", "M", .5, .4, .6, ["contamination", "communion"]),
  S("Cool With You", "NewJeans", 2023, "kpop", "C", .5, .5, .5, ["communion", "explore"]),
  S("Slow Dancing", "V", 2023, "kpop/rnb", "M", .5, .35, .6, ["rest", "communion"]),
  S("Still With You", "정국", 2020, "kpop/rnb", "M", .4, .3, .7, ["communion", "contamination"]),
  S("들꽃놀이", "RM", 2022, "kpop/hiphop", "S", .4, .55, .85, ["agency", "explore"]),
  S("00:00 (Zero O'Clock)", "BTS", 2020, "kpop", "M", .45, .45, .7, ["redemption", "rest"]),
  S("그대라는 시", "태연", 2019, "ost/kpop", "S", .4, .35, .75, ["communion"]),

  /* ── 감상곡 · 해외 인디 ── */
  S("Skinny Love", "Bon Iver", 2007, "indie", "S", .3, .4, .85, ["contamination"]),
  S("Mystery of Love", "Sufjan Stevens", 2017, "indie/ost", "M", .5, .3, .8, ["communion", "explore"]),
  S("Fourth of July", "Sufjan Stevens", 2015, "indie", "S", .2, .2, .95, ["contamination", "communion"]),
  S("Anchor", "Novo Amor", 2015, "indie", "S", .35, .3, .85, ["communion", "contamination"]),
  S("Intro", "The xx", 2009, "indie/electronic", "S", .5, .55, .65, ["agency", "explore"]),
  S("Angels", "The xx", 2012, "indie", "M", .45, .2, .75, ["communion"]),
  S("Youth", "Daughter", 2013, "indie", "S", .25, .45, .85, ["contamination", "explore"]),
  S("K.", "Cigarettes After Sex", 2017, "indie", "M", .4, .3, .75, ["communion", "contamination"]),
  S("Show Me How", "Men I Trust", 2018, "indie", "M", .55, .4, .6, ["rest", "communion"]),
  S("Open", "Rhye", 2012, "indie/rnb", "M", .55, .3, .65, ["communion", "rest"]),
  S("White Winter Hymnal", "Fleet Foxes", 2008, "indie", "S", .5, .45, .7, ["explore", "communion"]),
  S("Myth", "Beach House", 2012, "indie", "S", .45, .5, .8, ["agency", "explore"]),
  S("Do I Wanna Know?", "Arctic Monkeys", 2013, "indie/rock", "I", .35, .6, .6, ["agency", "explore"]),

  /* ── 감상곡 · 록·팝 명곡 ── */
  S("No Surprises", "Radiohead", 1997, "rock/indie", "S", .35, .3, .85, ["rest", "contamination"]),
  S("Wish You Were Here", "Pink Floyd", 1975, "rock", "S", .4, .35, .9, ["contamination", "communion"]),
  S("Fade Into You", "Mazzy Star", 1993, "rock/indie", "M", .4, .3, .75, ["communion", "explore"]),
  S("There Is a Light That Never Goes Out", "The Smiths", 1986, "rock/band", "S", .45, .55, .75, ["explore", "communion"]),
  S("Sparks", "Coldplay", 2000, "rock/band", "M", .45, .25, .7, ["communion", "contamination"]),
  S("Blackbird", "The Beatles", 1968, "rock", "U", .6, .25, .8, ["agency", "redemption"]),
  S("Time After Time", "Cyndi Lauper", 1983, "pop", "M", .5, .45, .65, ["communion"]),
  S("Both Sides Now", "Joni Mitchell", 2000, "pop", "S", .4, .25, .95, ["explore", "redemption"]),
  S("everything i wanted", "Billie Eilish", 2019, "pop/electronic", "S", .35, .35, .8, ["communion", "contamination"]),
  S("Shape of My Heart", "Sting", 1993, "pop", "S", .4, .35, .85, ["explore", "agency"]),
  S("When We Were Young", "Adele", 2015, "pop/soul", "S", .35, .45, .85, ["contamination", "communion"]),

  /* ── 감상곡 · 일렉트로닉 ── */
  S("Teardrop", "Massive Attack", 1998, "electronic", "S", .35, .45, .85, ["explore", "contamination"]),
  S("Porcelain", "Moby", 1999, "electronic", "M", .4, .45, .75, ["explore", "contamination"]),
  S("Retrograde", "James Blake", 2013, "electronic", "S", .35, .4, .85, ["communion", "contamination"]),
  S("Avril 14th", "Aphex Twin", 2001, "electronic/classical", "S", .45, .15, .85, ["rest", "explore"]),
  S("Awake", "Tycho", 2014, "electronic", "M", .65, .55, .65, ["agency", "explore"]),
  S("A Moment Apart", "ODESZA", 2017, "electronic", "S", .6, .6, .7, ["agency", "redemption"]),
  S("Loud Places", "Jamie xx", 2015, "electronic", "S", .5, .5, .7, ["contamination", "explore"]),

  /* ── 감상곡 · R&B·소울·힙합 ── */
  S("By Your Side", "Sade", 2000, "rnb/soul", "M", .6, .3, .7, ["communion", "redemption"]),
  S("Ivy", "Frank Ocean", 2016, "rnb", "S", .4, .4, .8, ["contamination", "communion"]),
  S("Sofa", "Crush", 2015, "rnb", "M", .35, .35, .7, ["contamination"]),
  S("(Sittin' On) The Dock of the Bay", "Otis Redding", 1968, "soul", "U", .5, .35, .75, ["rest", "explore"]),
  S("What's Going On", "Marvin Gaye", 1971, "soul", "S", .6, .45, .8, ["communion", "redemption"]),
  S("At Last", "Etta James", 1960, "soul/jazz", "S", .75, .3, .65, ["communion"]),
  S("River", "Leon Bridges", 2015, "soul", "S", .5, .25, .85, ["redemption"]),
  S("Aruarian Dance", "Nujabes", 2004, "hiphop/jazz", "M", .5, .35, .75, ["explore", "rest"]),
  S("Feather", "Nujabes", 2005, "hiphop/jazz", "S", .6, .5, .7, ["agency", "explore"]),
  S("Good News", "Mac Miller", 2020, "hiphop/rnb", "M", .45, .3, .85, ["rest", "redemption"]),
  S("If I Die Tomorrow", "빈지노", 2012, "hiphop", "S", .4, .45, .85, ["explore", "agency"]),
  S("빈차", "에픽하이", 2017, "hiphop", "S", .3, .4, .8, ["agency", "contamination"]),

  /* ── 감상곡 · 재즈 ── */
  S("Autumn Leaves", "Nat King Cole", 1955, "jazz", "M", .35, .2, .8, ["contamination", "rest"]),
  S("In a Sentimental Mood", "Duke Ellington & John Coltrane", 1963, "jazz", "S", .45, .2, .85, ["communion", "rest"]),
  S("Naima", "John Coltrane", 1960, "jazz", "S", .4, .2, .9, ["communion", "redemption"]),
  S("I Fall In Love Too Easily", "Chet Baker", 1954, "jazz", "M", .4, .15, .8, ["communion", "contamination"]),
  S("Last Train Home", "Pat Metheny Group", 1987, "jazz", "S", .55, .45, .8, ["agency", "explore"]),
  S("Valentine", "Laufey", 2022, "jazz", "M", .65, .25, .55, ["communion"]),
  S("I'll Be Seeing You", "Billie Holiday", 1944, "jazz", "M", .4, .15, .85, ["contamination", "communion"]),

  /* ── 감상곡 · 영화음악 ── */
  S("Yumeji's Theme", "Shigeru Umebayashi", 2000, "ost/classical", "S", .35, .35, .9, ["contamination", "communion"]),
  S("One Summer's Day", "Joe Hisaishi", 2001, "ost/classical", "M", .5, .25, .85, ["explore", "rest"]),
  S("Cinema Paradiso", "Ennio Morricone", 1988, "ost/classical", "S", .5, .3, .95, ["contamination", "redemption"]),
  S("Moon River", "Audrey Hepburn", 1961, "ost/jazz", "M", .5, .15, .75, ["explore", "communion"]),
  S("Mia & Sebastian's Theme", "Justin Hurwitz", 2016, "ost/jazz", "S", .35, .25, .85, ["contamination", "communion"]),
  S("La vie en rose", "Édith Piaf", 1947, "jazz", "S", .7, .3, .7, ["communion"]),
  S("Aqua", "Ryuichi Sakamoto", 1999, "classical/ost", "M", .5, .15, .9, ["rest", "redemption"]),

  /* ── 감상곡 · 클래식 ── */
  S("Arabesque No. 1", "Claude Debussy", 1891, "classical", "M", .6, .3, .8, ["explore", "rest"]),
  S("Gnossienne No. 1", "Erik Satie", 1893, "classical", "S", .3, .15, .9, ["explore", "contamination"]),
  S("Nocturne No. 20 in C-Sharp Minor", "Frédéric Chopin", 1830, "classical", "S", .2, .2, .95, ["contamination"]),
  S("Träumerei", "Robert Schumann", 1838, "classical", "M", .5, .1, .85, ["rest", "communion"]),
  S("Cello Suite No. 1 Prélude", "J.S. Bach", 1720, "classical", "S", .6, .3, .9, ["agency", "redemption"]),
  S("On the Nature of Daylight", "Max Richter", 2004, "classical/ost", "S", .3, .25, .98, ["contamination", "redemption"]),
  S("Saman", "Ólafur Arnalds", 2018, "classical", "M", .4, .1, .85, ["rest"]),
  S("Liebestraum No. 3", "Franz Liszt", 1850, "classical", "S", .55, .35, .85, ["communion", "redemption"]),
  S("The Swan", "Camille Saint-Saëns", 1886, "classical", "M", .5, .15, .85, ["rest", "communion"]),
];
if (typeof window !== "undefined") window.SONGS = SONGS;
if (typeof module !== "undefined" && module.exports) module.exports = SONGS;
})();
