-- Expiring live-session codes and server-authoritative classroom responses.
create extension if not exists pgcrypto;

create table public.classroom_join_codes (
  room_id uuid primary key references public.classroom_rooms on delete cascade,
  code text not null unique check (code ~ '^[A-F0-9]{8}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.classroom_participants (
  room_id uuid not null references public.classroom_rooms on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create table public.classroom_join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  attempted_at timestamptz not null default now(),
  success boolean not null
);
create index classroom_join_attempts_recent_idx on public.classroom_join_attempts(user_id,attempted_at desc);
create index classroom_participants_user_idx on public.classroom_participants(user_id);
alter table public.classroom_join_codes enable row level security;
alter table public.classroom_participants enable row level security;
alter table public.classroom_join_attempts enable row level security;
grant select on public.classroom_join_codes,public.classroom_participants to authenticated;
create policy "tutor reads live code" on public.classroom_join_codes for select to authenticated using(
  exists(select 1 from public.classroom_rooms r where r.id=room_id and r.tutor_id=auth.uid() and private.is_tutor())
);
create policy "participants read membership" on public.classroom_participants for select to authenticated using(
  user_id=auth.uid() or exists(select 1 from public.classroom_rooms r where r.id=room_id and r.tutor_id=auth.uid())
);
insert into public.classroom_participants(room_id,user_id) select id,user_id from public.classroom_rooms on conflict do nothing;
drop policy if exists "classroom participants" on public.classroom_rooms;
create policy "joined classroom participants" on public.classroom_rooms for select to authenticated using(
  (tutor_id=auth.uid() and private.is_tutor()) or exists(
    select 1 from public.classroom_participants p where p.room_id=classroom_rooms.id and p.user_id=auth.uid()
  )
);
revoke insert on public.classroom_rooms from authenticated;

create function public.create_live_classroom(student_uuid uuid,lesson_text text)
returns table(room_id uuid,join_code text,expires_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare new_room uuid;new_code text;code_expiry timestamptz:=now()+interval '2 hours';
begin
  if not private.is_tutor() or not exists(select 1 from public.tutor_students where tutor_id=auth.uid() and user_id=student_uuid) then raise exception 'Tutor access required';end if;
  if not exists(select 1 from public.lessons where id=lesson_text and (user_id is null or user_id=auth.uid())) then raise exception 'Lesson not available';end if;
  insert into public.classroom_rooms(tutor_id,user_id,lesson_id) values(auth.uid(),student_uuid,lesson_text) returning id into new_room;
  loop new_code:=upper(encode(gen_random_bytes(4),'hex'));exit when not exists(select 1 from public.classroom_join_codes where code=new_code);end loop;
  insert into public.classroom_join_codes(room_id,code,expires_at) values(new_room,new_code,code_expiry);
  return query select new_room,new_code,code_expiry;
end $$;

create function public.join_live_classroom(join_code_input text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare target_room uuid;
begin
  if auth.uid() is null or not private.is_approved() then return null;end if;
  if (select count(*) from public.classroom_join_attempts where user_id=auth.uid() and attempted_at>now()-interval '5 minutes')>=10 then return null;end if;
  select r.id into target_room from public.classroom_join_codes c join public.classroom_rooms r on r.id=c.room_id
  where c.code=upper(trim(join_code_input)) and c.expires_at>now() and c.revoked_at is null and r.status='live' and r.user_id=auth.uid();
  insert into public.classroom_join_attempts(user_id,success) values(auth.uid(),target_room is not null);
  if target_room is null then return null;end if;
  insert into public.classroom_participants(room_id,user_id) values(target_room,auth.uid()) on conflict do nothing;
  return target_room;
end $$;

alter table public.classroom_responses add column question_id text references public.quiz_questions on delete set null,add column is_correct boolean;
drop policy if exists "student answer live activity" on public.classroom_responses;
drop policy if exists "student revise current answer" on public.classroom_responses;
revoke insert,update on public.classroom_responses from authenticated;

create function public.submit_classroom_response(room_uuid uuid,activity_version_input integer,response_text text,response_uuid uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare current_room public.classroom_rooms;graded boolean;
begin
  select * into current_room from public.classroom_rooms where id=room_uuid for share;
  if current_room.id is null or current_room.status<>'live' or current_room.version<>activity_version_input or current_room.user_id<>auth.uid() or not private.is_approved()
    or not exists(select 1 from public.classroom_participants where room_id=room_uuid and user_id=auth.uid()) then raise exception 'Live activity is no longer available';end if;
  if length(trim(response_text)) not between 1 and 12000 then raise exception 'Invalid response';end if;
  if current_room.activity='quiz' and current_room.question_id is not null then
    select lower(trim(answer))=lower(trim(response_text)) into graded from public.quiz_questions where id=current_room.question_id;
  else graded:=null;end if;
  insert into public.classroom_responses(id,room_id,user_id,activity_version,response,submitted_at,question_id,is_correct)
  values(response_uuid,room_uuid,auth.uid(),activity_version_input,trim(response_text),now(),current_room.question_id,graded)
  on conflict(room_id,user_id,activity_version) do update set response=excluded.response,submitted_at=now(),question_id=excluded.question_id,is_correct=excluded.is_correct;
  return graded;
end $$;

revoke all on function public.create_live_classroom(uuid,text),public.join_live_classroom(text),public.submit_classroom_response(uuid,integer,text,uuid) from public;
grant execute on function public.create_live_classroom(uuid,text),public.join_live_classroom(text),public.submit_classroom_response(uuid,integer,text,uuid) to authenticated;
