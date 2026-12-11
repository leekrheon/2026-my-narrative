/* 2026 My Narrative — 공용 설정 (모바일 / 와 데스크톱 /screen/ 이 함께 읽어요)
 * SUPABASE_ANON_KEY 를 비워두거나 "__FILL__" 이면 모바일은 데모 모드(이 기기에만 저장)로 동작해요. */
window.NARRATIVE_CONFIG = {
  SUPABASE_URL: "https://edapgkcxrdgilunzachw.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkYXBna2N4cmRnaWx1bnphY2h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NDY0MzYsImV4cCI6MjExMjAyMjQzNn0.0U8cS0iClmz6vAv8diBMAsKpV6gXSD6epYgymR6Jx1o",
  TABLE: "narrative_queue",
  SPOTIFY_CLIENT_ID: "9ca8c98fe0d84ddaae6c2e34419954e3",
  SPOTIFY_REDIRECT: location.origin + "/screen/",   // 운영: https://www.imby.team/screen/
  SITE_URL: "https://www.imby.team/",
  /* 같은 취향을 가진 사람과 한 곡 묶기 (비교와 규칙은 Supabase 의 narrative_match, 마이그레이션 narrative_match_by_wait_time)
   *   기준은 앞으로 남은 재생 시간 (곡당 3분 30초로 계산)
   *   4분 이하 → 아주 닮았을 때만 / 7분 이하 → 어지간히 비슷하면 / 10분 이하 → 조금만 비슷해도 / 10분 초과 → 무조건 묶음
   *   한 곡 최대 MATCH_MAX명, 남은 시간 15분 초과면 +1명. 휴대폰에는 어느 경우든 같은 "공통된 서사" 매칭 화면이 떠요 */
  MATCH_MAX: 3,     // 한 곡을 함께 듣는 최대 인원
};
