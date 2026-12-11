-- 2026 My Narrative: B1 재생 대기열 (참고용 — 실제 스키마는 Supabase 에서 직접 생성)
create table if not exists narrative_queue (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  nickname text not null check (char_length(nickname) <= 20),
  song_title text not null,
  artist text not null,
  spotify_uri text,
  narrative_type text,
  valence real,
  energy real,
  answers jsonb,
  story text,
  device_token text,
  status text not null default 'queued' check (status in ('queued','playing','done','skipped')),
  started_at timestamptz
);

alter table narrative_queue enable row level security;

-- 휴대폰(anon): status='queued' 인 행 추가 + 전체 조회. update/delete 없음.
create policy "anon insert" on narrative_queue for insert to anon with check (status = 'queued');
create policy "anon read"   on narrative_queue for select to anon using (true);

-- device_token 당 60초에 1회 (에러 메시지에 'rate_limited')
create or replace function narrative_rate_limit() returns trigger language plpgsql security definer as $$
begin
  if new.device_token is not null and exists (
    select 1 from narrative_queue where device_token = new.device_token and created_at > now() - interval '60 seconds'
  ) then raise exception 'rate_limited'; end if;
  return new;
end $$;
create trigger narrative_rate_limit before insert on narrative_queue for each row execute function narrative_rate_limit();

-- 화면 비밀키 (값은 여기 적지 말 것)
-- create table narrative_secret (k text primary key);  insert into narrative_secret values ('<screen-key>');

-- claim_next: 'playing' 행이 있으면 그것을, 없으면 가장 오래된 'queued' 를 'playing' 으로 올려서 반환 (0 또는 1행)
create or replace function claim_next(p_key text) returns setof narrative_queue
language plpgsql security definer set search_path = public as $$
declare r narrative_queue;
begin
  if not exists (select 1 from narrative_secret where k = p_key) then raise exception 'forbidden'; end if;
  select * into r from narrative_queue where status = 'playing' order by id limit 1;
  if found then return next r; return; end if;
  update narrative_queue set status = 'playing', started_at = now()
   where id = (select id from narrative_queue where status = 'queued' order by id limit 1 for update skip locked)
   returning * into r;
  if found then return next r; end if;
end $$;

-- finish_song: done / skipped 로 마감
create or replace function finish_song(p_key text, p_id bigint, p_skipped boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from narrative_secret where k = p_key) then raise exception 'forbidden'; end if;
  update narrative_queue set status = case when p_skipped then 'skipped' else 'done' end where id = p_id;
end $$;

grant execute on function claim_next(text), finish_song(text, bigint, boolean) to anon;

alter publication supabase_realtime add table narrative_queue;

-- 2026-12-10 추가 (마이그레이션 narrative_match_people_update, 원문은 Supabase 마이그레이션 기록)
--   설문 답은 narrative_private 에만 있고 anon 은 읽을 수 없어요. 아래 함수가 서버 안에서 비교해 겹친 것만 돌려줘요.
--   narrative_match(p_ans, p_token, p_max) : 같은 취향인 대기 그룹. 대기 곡 수에 따라 기준과 인원이 달라져요 (규칙은 config.js MATCH_MAX 설명, 마이그레이션 narrative_match_by_queue_length)
--   narrative_people(p_ans, p_token, p_title, p_artist)    : 최근 12시간 참가자 중 닮은 3명
--   narrative_update(p_id, p_key, p_message, p_type, p_story, p_answers) : 노래를 올린 뒤 쓴 답 덧붙이기 (p_key 는 올릴 때 answers.key 로 보낸 값)
--   narrative_split_private : answers 중 match(겹친 키워드)만 공개 표에 남겨요

-- 2026-12-10 새 설문 화면(index.html): 표와 함수는 그대로 쓰고, narrative_private.answers 에 아래 값이 더 담겨요
--   next        : 새해에 쓰고 싶은 이야기 (이제 노래를 고른 뒤에 물어서 narrative_update 로 들어와요)
--   place, first, thanks : 자주 머문 곳, 처음 해본 일, 고마웠던 사람
--   narrative   : { genre, start, cast[], month, line[5](1·4·7·10·12월, 0~100), end, title }
--   생년월일과 고르는 패턴은 저장하지 않아요 (리포트를 쓸 때만 사용)

-- 리포트 끝에서 받는 이메일: 표는 직접 못 읽고, 동의를 모두 한 주소만 함수로 추가 (중복이면 조용히 true)
--   narrative_email(email, privacy_ok, marketing_ok, consent_version, created_at)
--   narrative_subscribe(p_email, p_privacy, p_marketing, p_version) → boolean

-- 공개 키 권한: narrative_queue 는 화면에 필요한 열만 읽기(device_token 제외), 신청에 필요한 열만 추가. 나머지 표는 전부 막음
-- narrative_slot_take / narrative_slot_free : 인스타 동시 수집 4자리, narrative_allow : AI·수집 시간당 상한 (service_role 전용)

-- 2026-12-11 재생 이상 알림 (마이그레이션 narrative_screen_alert): 문제가 생기면 앤드류 봇이 Slack DM 으로 알려줘요
--   narrative_beat(p_key, p_host, p_on, p_title) : 재생 노트북이 10초마다 보내는 생존 신호
--   예약 작업 narrative-watch (10초마다)          : 신호가 30초 넘게 끊기면 narrative-alert 함수를 불러 알림
--   Edge Function narrative-alert                 : 비밀값 SLACK_BOT_TOKEN 필요

-- 2026-12-11 API 사용량 알림: narrative-report 가 쓸 때마다 narrative_quota 에 기록 → 예약 작업 narrative-usage(30초마다) → Edge Function narrative-usage 가 앤드류 봇으로 Slack DM
--   시험: update narrative_quota set test = true where what = 'openrouter';

-- 2026-12-11 narrative_match 기준 변경 (마이그레이션 narrative_match_by_wait_time): 대기 곡 수 대신 남은 재생 시간(곡당 210초)
--   10분 초과면 취향과 상관없이 묶어서, 누가 보내든 10~15분 안에 자기 곡이 나오게 해요 (세부는 config.js MATCH_MAX 설명)

-- 2026-12-11 운영 감시 (마이그레이션 narrative_rules_and_queue_alarm, narrative_health_watch)
--   narrative_rules : 묶기 기준(force_sec, cap)과 밀림 알림 기준(alert_sec). 앤드류 봇(narrative-bot)에서 태그로 바꿈
--   narrative_health() : 사이트 접속(1분마다 확인), 곡 멈춤, 신청 폭주, 휴대폰 오류(narrative_oops), AI 한도·크레딧
--   예약 작업 narrative-watch(10초) : 문제가 생기면 바로, 계속되면 15분마다, 풀리면 한 번 Slack DM
--   예약 작업 narrative-report-5min : 행사 중(재생 중이거나 최근 30분 신청이 있을 때)만 5분 현황 DM
--   앤드류 태그: Slack 이벤트는 기존 Apps Script(메일 봇)가 받고, #narrative 에서 대기열·묶기·보고 관련 말만 narrative-bot 으로 넘김 (narrativeForward_)
--   5분 현황: narrative_rules.report_on / report_from (2026-12-11 17:20 시작). 앤드류에게 "보고 멈춰" 로 끔
