-- Proshno Korun database schema
-- Run this whole file once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- It is safe to re-run: it drops and recreates functions/triggers/policies, and uses IF NOT EXISTS for tables.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Thinker',
  lang text not null default 'bn' check (lang in ('bn', 'en')),
  chinta_score integer not null default 0,
  role text not null default 'user' check (role in ('user', 'mod', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id serial primary key,
  slug text unique not null,
  name_bn text not null,
  name_en text not null,
  example_bn text,
  example_en text,
  sort_order integer not null default 0
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category_id integer not null references public.categories(id),
  title text not null check (char_length(title) between 10 and 300),
  body text check (body is null or char_length(body) <= 4000),
  language text not null default 'bn' check (language in ('bn', 'en')),
  status text not null default 'live' check (status in ('live', 'removed')),
  open_check jsonb,
  parent_answer_id uuid,
  ai_due_at timestamptz not null default (now() + interval '24 hours'),
  ai_answered_at timestamptz,
  ai_attempts integer not null default 0,
  answer_count integer not null default 0,
  think_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete cascade,
  is_ai boolean not null default false,
  body text not null check (char_length(body) between 1 and 8000),
  reasoning text check (reasoning is null or char_length(reasoning) <= 4000),
  follow_ups jsonb,
  made_me_think_count integer not null default 0,
  agree_count integer not null default 0,
  is_asker_pick boolean not null default false,
  created_at timestamptz not null default now(),
  check ((is_ai and author_id is null) or (not is_ai and author_id is not null))
);

do $$ begin
  alter table public.questions
    add constraint questions_parent_answer_fk
    foreign key (parent_answer_id) references public.answers(id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.answers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('made_me_think', 'agree')),
  created_at timestamptz not null default now(),
  unique (answer_id, user_id, type)
);

create table if not exists public.reputation_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  points integer not null,
  source_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('question', 'answer')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (target_type, target_id, reporter_id)
);

create table if not exists public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  question_id uuid references public.questions(id) on delete set null,
  kind text not null check (kind in ('open_check', 'answer')),
  status text not null check (status in ('ok', 'error')),
  model text,
  input_tokens integer,
  output_tokens integer,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists questions_category_idx on public.questions(category_id, created_at desc);
create index if not exists questions_created_idx on public.questions(created_at desc);
create index if not exists questions_ai_due_idx on public.questions(ai_due_at) where ai_answered_at is null;
create index if not exists answers_question_idx on public.answers(question_id, created_at);
create index if not exists answers_author_idx on public.answers(author_id);
create index if not exists rep_user_idx on public.reputation_events(user_id, created_at desc);
-- At most one AI answer per question, even if two jobs race.
create unique index if not exists answers_one_ai_per_question on public.answers(question_id) where is_ai;

-- ---------------------------------------------------------------------------
-- Helper: award Chinta points (keeps an auditable event log + cached total)
-- ---------------------------------------------------------------------------

create or replace function public.award_points(p_user uuid, p_type text, p_points integer, p_source uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_points = 0 then return; end if;
  insert into reputation_events(user_id, type, points, source_id) values (p_user, p_type, p_points, p_source);
  update profiles set chinta_score = chinta_score + p_points where id = p_user;
end $$;

-- ---------------------------------------------------------------------------
-- New user -> profile
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1), 'Thinker')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Answers: counts, AI timing, points
-- ---------------------------------------------------------------------------

create or replace function public.on_answer_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  q questions%rowtype;
begin
  select * into q from questions where id = new.question_id for update;

  if new.is_ai then
    update questions set ai_answered_at = now() where id = new.question_id;
    return new;
  end if;

  update questions set answer_count = answer_count + 1 where id = new.question_id
    returning * into q;

  -- Busy questions get the AI sooner: once 3+ human answers, pull ai_due_at
  -- forward to now, but never earlier than 6 hours after the question was posted.
  if q.answer_count >= 3 and q.ai_answered_at is null then
    update questions
      set ai_due_at = least(ai_due_at, greatest(now(), created_at + interval '6 hours'))
      where id = q.id;
  end if;

  -- +5 for answering before the AI joins (only thoughtful-length answers, not your own question)
  if q.ai_answered_at is null and char_length(new.body) >= 200 and new.author_id <> q.author_id then
    perform award_points(new.author_id, 'answered_before_ai', 5, new.id);
  end if;

  -- +10 to the asker when their question reaches 5 human answers
  if q.answer_count = 5 then
    perform award_points(q.author_id, 'question_5_answers', 10, q.id);
  end if;

  return new;
end $$;

drop trigger if exists answers_after_insert on public.answers;
create trigger answers_after_insert after insert on public.answers
  for each row execute function public.on_answer_insert();

create or replace function public.on_answer_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not old.is_ai then
    update questions set answer_count = greatest(answer_count - 1, 0) where id = old.question_id;
  end if;
  return old;
end $$;

drop trigger if exists answers_after_delete on public.answers;
create trigger answers_after_delete after delete on public.answers
  for each row execute function public.on_answer_delete();

-- ---------------------------------------------------------------------------
-- Reactions: counts + points (+10 made me think, +2 agree). No self-reactions.
-- ---------------------------------------------------------------------------

create or replace function public.on_reaction_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  r reactions%rowtype;
  a answers%rowtype;
  delta integer;
  pts integer;
begin
  if tg_op = 'INSERT' then r := new; delta := 1; else r := old; delta := -1; end if;
  select * into a from answers where id = r.answer_id;
  if not found then return null; end if;

  if r.type = 'made_me_think' then
    update answers set made_me_think_count = greatest(made_me_think_count + delta, 0) where id = a.id;
    update questions set think_count = greatest(think_count + delta, 0) where id = a.question_id;
    pts := 10;
  else
    update answers set agree_count = greatest(agree_count + delta, 0) where id = a.id;
    pts := 2;
  end if;

  -- AI answers never earn reputation.
  if not a.is_ai then
    perform award_points(a.author_id, 'reaction_' || r.type, pts * delta, r.id);
  end if;
  return null;
end $$;

drop trigger if exists reactions_after_change on public.reactions;
create trigger reactions_after_change after insert or delete on public.reactions
  for each row execute function public.on_reaction_change();

create or replace function public.check_reaction_not_self()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from answers where id = new.answer_id and author_id = new.user_id) then
    raise exception 'You cannot react to your own answer';
  end if;
  return new;
end $$;

drop trigger if exists reactions_before_insert on public.reactions;
create trigger reactions_before_insert before insert on public.reactions
  for each row execute function public.check_reaction_not_self();

-- ---------------------------------------------------------------------------
-- Follow-up (spin-off) questions: +8 to the answer's author
-- ---------------------------------------------------------------------------

create or replace function public.on_question_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a answers%rowtype;
begin
  if new.parent_answer_id is not null then
    select * into a from answers where id = new.parent_answer_id;
    if found and not a.is_ai and a.author_id <> new.author_id then
      perform award_points(a.author_id, 'spun_off_question', 8, new.id);
    end if;
  end if;
  return new;
end $$;

drop trigger if exists questions_after_insert on public.questions;
create trigger questions_after_insert after insert on public.questions
  for each row execute function public.on_question_insert();

-- ---------------------------------------------------------------------------
-- Asker's pick ("most thought-provoking"): +15, one per question, can be moved
-- ---------------------------------------------------------------------------

create or replace function public.pick_answer(p_answer uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  a answers%rowtype;
  q questions%rowtype;
  prev answers%rowtype;
begin
  select * into a from answers where id = p_answer;
  if not found then raise exception 'Answer not found'; end if;
  if a.is_ai then raise exception 'The AI answer cannot be picked'; end if;
  select * into q from questions where id = a.question_id;
  if q.author_id <> auth.uid() then raise exception 'Only the asker can pick'; end if;
  if a.author_id = q.author_id then raise exception 'You cannot pick your own answer'; end if;

  select * into prev from answers where question_id = q.id and is_asker_pick limit 1;
  if found then
    if prev.id = a.id then return; end if;
    update answers set is_asker_pick = false where id = prev.id;
    perform award_points(prev.author_id, 'asker_pick_removed', -15, prev.id);
  end if;

  update answers set is_asker_pick = true where id = a.id;
  perform award_points(a.author_id, 'asker_pick', 15, a.id);
end $$;

grant execute on function public.pick_answer(uuid) to authenticated;
revoke execute on function public.award_points(uuid, text, integer, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- Reads are public. Users can only write their own rows. Questions and AI
-- answers are inserted by the server (service role) after the AI check.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.reactions enable row level security;
alter table public.reputation_events enable row level security;
alter table public.reports enable row level security;
alter table public.ai_jobs enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

-- Users may only change their name and language, not score or role.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, lang) on public.profiles to authenticated;

drop policy if exists "categories readable" on public.categories;
create policy "categories readable" on public.categories for select using (true);

drop policy if exists "live questions readable" on public.questions;
create policy "live questions readable" on public.questions for select using (status = 'live');

drop policy if exists "answers readable" on public.answers;
create policy "answers readable" on public.answers for select
  using (exists (select 1 from public.questions q where q.id = question_id and q.status = 'live'));
drop policy if exists "own answer insert" on public.answers;
create policy "own answer insert" on public.answers for insert to authenticated
  with check (auth.uid() = author_id and is_ai = false and is_asker_pick = false
              and made_me_think_count = 0 and agree_count = 0 and follow_ups is null);
drop policy if exists "own answer delete" on public.answers;
create policy "own answer delete" on public.answers for delete to authenticated
  using (auth.uid() = author_id);

drop policy if exists "reactions readable" on public.reactions;
create policy "reactions readable" on public.reactions for select using (true);
drop policy if exists "own reaction insert" on public.reactions;
create policy "own reaction insert" on public.reactions for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "own reaction delete" on public.reactions;
create policy "own reaction delete" on public.reactions for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists "own rep events readable" on public.reputation_events;
create policy "own rep events readable" on public.reputation_events for select using (true);

drop policy if exists "own report insert" on public.reports;
create policy "own report insert" on public.reports for insert to authenticated
  with check (auth.uid() = reporter_id);

-- ai_jobs: no policies = only the service role can read/write.

-- ---------------------------------------------------------------------------
-- Seed: 12 starter categories
-- ---------------------------------------------------------------------------

insert into public.categories (slug, name_bn, name_en, example_bn, example_en, sort_order) values
  ('life-philosophy', 'জীবন ও দর্শন', 'Life & Philosophy', 'কেউ না দেখলে জীবনকে অর্থপূর্ণ মনে হয় কীসে?', 'What makes a life feel meaningful when nobody is watching?', 1),
  ('ethics', 'নৈতিকতা', 'Ethics & Dilemmas', 'বড় একটা প্রতিশ্রুতি রাখতে ছোট একটা ভাঙা কি কখনো ঠিক?', 'Is it ever right to break a promise to keep a bigger one?', 2),
  ('society-culture', 'সমাজ ও সংস্কৃতি', 'Society & Culture', 'সোশ্যাল মিডিয়া আমাদের পরিবারে "সম্মান"-এর মানে কীভাবে বদলে দিয়েছে?', 'How has social media changed what "respect" means in our families?', 3),
  ('education-career', 'শিক্ষা ও ক্যারিয়ার', 'Education & Career', 'পরীক্ষা না থাকলে একটা স্কুল দেখতে কেমন হতো?', 'What would a school look like if exams didn''t exist?', 4),
  ('science-nature', 'বিজ্ঞান ও প্রকৃতি', 'Science & Nature', 'মানুষ অজানার দিকে এত টান অনুভব করে কেন?', 'Why do you think humans are so drawn to the unknown?', 5),
  ('technology-future', 'প্রযুক্তি ও ভবিষ্যৎ', 'Technology & Future', 'AI-এর কারণে মানুষের কোন দক্ষতার গুরুত্ব কমবে না, বরং বাড়বে?', 'Which human skill will matter more, not less, because of AI?', 6),
  ('mind-relationships', 'মন ও সম্পর্ক', 'Psychology & Relationships', 'অন্যকে ক্ষমা করার চেয়ে নিজেকে ক্ষমা করা কঠিন কেন?', 'Why is it harder to forgive ourselves than others?', 7),
  ('history', 'ইতিহাস', 'History', 'একটা ঐতিহাসিক সিদ্ধান্ত উল্টো হলে বাংলা কেমন হতো?', 'How would Bengal be different if one historical decision went the other way?', 8),
  ('economy-money', 'অর্থনীতি', 'Economy & Money', '"যথেষ্ট টাকা" মানে কী, আর সেটা কে ঠিক করে?', 'What does "enough money" mean, and who decides?', 9),
  ('arts-literature', 'শিল্প ও সাহিত্য', 'Arts & Literature', 'কিছু কবিতা ১০০ বছর পরেও কেন কষ্ট দেয়?', 'Why do some poems still hurt 100 years later?', 10),
  ('environment-cities', 'পরিবেশ ও শহর', 'Environment & Cities', 'ঢাকাকে কী করলে মানুষ হাঁটতে চাইবে এমন শহর বানানো যায়?', 'What would make Dhaka a city people want to walk in?', 11),
  ('what-if', 'যদি…', 'What if…', 'যদি একদিন কেউ মিথ্যা বলতে না পারত?', 'What if nobody could lie for one day?', 12)
on conflict (slug) do update set
  name_bn = excluded.name_bn, name_en = excluded.name_en,
  example_bn = excluded.example_bn, example_en = excluded.example_en, sort_order = excluded.sort_order;
