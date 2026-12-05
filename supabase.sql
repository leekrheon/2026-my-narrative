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
