/* 2026 My Narrative — 공용 설정 (모바일 / 와 데스크톱 /screen/ 이 함께 읽어요)
 * SUPABASE_ANON_KEY 를 비워두거나 "__FILL__" 이면 모바일은 데모 모드(이 기기에만 저장)로 동작해요. */
window.NARRATIVE_CONFIG = {
  SUPABASE_URL: "https://edapgkcxrdgilunzachw.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkYXBna2N4cmRnaWx1bnphY2h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NDY0MzYsImV4cCI6MjExMjAyMjQzNn0.0U8cS0iClmz6vAv8diBMAsKpV6gXSD6epYgymR6Jx1o",
  TABLE: "narrative_queue",
  SPOTIFY_CLIENT_ID: "9ca8c98fe0d84ddaae6c2e34419954e3",
  SPOTIFY_REDIRECT: location.origin + "/screen/",   // 운영: https://www.imby.team/screen/
  SITE_URL: "https://www.imby.team/",
  MATCH_MIN: 0.4,   // 비슷한 한 해 매칭 기준(0~1). 낮출수록 더 자주 곡이 겹쳐 재생 시간이 줄어요
  MATCH_MAX: 3,     // 한 곡을 함께 듣는 최대 인원
};
