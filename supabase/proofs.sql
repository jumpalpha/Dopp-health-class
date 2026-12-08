-- proofs.sql — "Turn in proof" (added 2026-11-30, T2 on).
-- Students upload a screenshot/photo as proof for small Schoology assignments that have no
-- doppsclass.com activity: CSI sign-up, Advanced Opportunities sign-up, Magic School Image Maker,
-- and the optional Poster. Mr. Dopp approves or returns each one on the Teacher Dashboard
-- ("Proof Check"); Grading Time posts approved scores to the matching Schoology assignment and
-- records posted_score. Page: proof.html. Teacher view: proof_teacher.js.
-- Same 3-week rule as the rest of graded work: an item opens 21 days before it is due (TEST exempt).

create table if not exists public.proofs (
  student_id    uuid not null references public.students(id) on delete cascade,
  trimester     text not null,
  item          text not null,
  img           text,                                  -- data:image/jpeg;base64,... (shrunk on the device)
  note          text,                                  -- student's note (optional)
  status        text not null default 'pending',       -- pending | approved | returned
  score         int,                                   -- set on approval
  teacher_note  text,
  submitted_at  timestamptz not null default now(),
  reviewed_at   timestamptz,
  posted_score  int,                                   -- what Grading Time last posted to Schoology
  posted_at     timestamptz,
  primary key (student_id, trimester, item)
);
alter table public.proofs enable row level security;   -- no policies: only the functions below touch it

-- The items. Schoology ids are the T2 2026-27 course (8444706535).
create or replace function public._pf_items(p_trimester text)
returns jsonb language sql immutable as $$
  select case when p_trimester = '2026-T2' then '[
    {"key":"csi","name":"00a - Part 1: CSI Sign-up (proof)","pts":10,"due":"2026-12-10","sg":"8665295316",
     "how":"Sign up for college credit at CSI. Upload a screenshot that shows you are signed up (your name must show)."},
    {"key":"ao","name":"00b - Part 2: Advanced Opportunities Sign-up (proof)","pts":10,"due":"2026-12-10","sg":"8664748201",
     "how":"Sign up with Advanced Opportunities. Upload a screenshot of the green Approved dot (your name must show)."},
    {"key":"imagemaker","name":"Magic School - Image Maker","pts":10,"due":"2026-12-10","sg":"8664748172",
     "how":"Make a picture that represents you in Magic School Image Maker. Upload the picture (bonus: hide the word Dopp in it)."},
    {"key":"poster","name":"00 - Poster (Optional)","pts":100,"due":"2027-02-26","sg":"8664748189",
     "how":"Optional. Make a poster about anything related to health. Upload a clear photo of the whole poster."}
  ]'::jsonb else '[]'::jsonb end;
$$;

create or replace function public._pf_item(p_trimester text, p_item text)
returns jsonb language sql immutable as $$
  select x from jsonb_array_elements(public._pf_items(p_trimester)) x where x->>'key' = p_item;
$$;

-- Student: the items with their own status (no images, to keep it light)
create or replace function public.pf_status(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_test boolean;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select class_code = 'TEST' into v_test from public.students where id = p_student_id;
  return jsonb_build_object('today', (now() at time zone 'America/Denver')::date, 'test', v_test,
    'items', coalesce((select jsonb_agg(i || jsonb_build_object(
        'opens', ((i->>'due')::date - 21),
        'status', p.status, 'score', p.score, 'teacher_note', p.teacher_note, 'note', p.note,
        'submitted_at', p.submitted_at, 'has_img', p.img is not null) order by ord)
      from jsonb_array_elements(public._pf_items(p_trimester)) with ordinality t(i, ord)
      left join public.proofs p on p.student_id = p_student_id and p.trimester = p_trimester and p.item = i->>'key'), '[]'::jsonb));
end $$;

-- Student: turn in (or replace) proof. Approved proof can't be replaced.
create or replace function public.pf_submit(p_student_id uuid, p_pin_hash text, p_trimester text, p_item text, p_img text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb; v_test boolean; v_status text;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  it := public._pf_item(p_trimester, p_item);
  if it is null then raise exception 'Unknown item'; end if;
  select class_code = 'TEST' into v_test from public.students where id = p_student_id;
  if not coalesce(v_test, false) and (now() at time zone 'America/Denver')::date < (it->>'due')::date - 21 then
    raise exception 'This opens % (3 weeks before it''s due).', to_char((it->>'due')::date - 21, 'Mon DD');
  end if;
  if p_img is null or length(p_img) > 700000 then raise exception 'Picture is missing or too large'; end if;
  if p_img !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' then raise exception 'Picture must be a JPEG'; end if;
  select status into v_status from public.proofs where student_id = p_student_id and trimester = p_trimester and item = p_item;
  if v_status = 'approved' then raise exception 'Already approved. Ask Mr. Dopp if something needs to change.'; end if;
  insert into public.proofs (student_id, trimester, item, img, note, status, submitted_at)
       values (p_student_id, p_trimester, p_item, p_img, left(nullif(btrim(p_note), ''), 500), 'pending', now())
  on conflict (student_id, trimester, item) do update
     set img = excluded.img, note = excluded.note, status = 'pending', score = null,
         teacher_note = null, reviewed_at = null, submitted_at = now();
  return public.pf_status(p_student_id, p_pin_hash, p_trimester);
end $$;

-- Teacher: every proof for the trimester (no images), newest first
create or replace function public.pf_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return jsonb_build_object('items', public._pf_items(p_trimester), 'proofs', coalesce((select jsonb_agg(jsonb_build_object(
      'student_id', p.student_id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'item', p.item, 'status', p.status, 'score', p.score, 'note', p.note, 'teacher_note', p.teacher_note,
      'submitted_at', p.submitted_at, 'reviewed_at', p.reviewed_at, 'posted_score', p.posted_score) order by p.submitted_at desc)
    from public.proofs p join public.students s on s.id = p.student_id
   where p.trimester = p_trimester and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'), '[]'::jsonb));
end $$;

create or replace function public.pf_teacher_img(p_teacher_pass text, p_student_id uuid, p_trimester text, p_item text)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return (select img from public.proofs where student_id = p_student_id and trimester = p_trimester and item = p_item);
end $$;

-- Teacher: approve (score defaults to full points) or return (with a note the student sees)
create or replace function public.pf_teacher_review(p_teacher_pass text, p_student_id uuid, p_trimester text, p_item text,
                                                    p_action text, p_score int, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  it := public._pf_item(p_trimester, p_item);
  if it is null then raise exception 'Unknown item'; end if;
  if p_action = 'approve' then
    update public.proofs set status = 'approved', reviewed_at = now(), teacher_note = nullif(btrim(p_note), ''),
           score = greatest(0, least(coalesce(p_score, (it->>'pts')::int), (it->>'pts')::int))
     where student_id = p_student_id and trimester = p_trimester and item = p_item;
  elsif p_action = 'return' then
    update public.proofs set status = 'returned', reviewed_at = now(), score = null,
           teacher_note = coalesce(nullif(btrim(p_note), ''), 'Please upload a clearer proof.')
     where student_id = p_student_id and trimester = p_trimester and item = p_item;
  else raise exception 'Unknown action'; end if;
  if not found then raise exception 'No proof found'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._pf_items(text) from public;
revoke all on function public._pf_item(text, text) from public;
revoke all on function public.pf_status(uuid, text, text) from public;
revoke all on function public.pf_submit(uuid, text, text, text, text, text) from public;
revoke all on function public.pf_teacher_list(text, text) from public;
revoke all on function public.pf_teacher_img(text, uuid, text, text) from public;
revoke all on function public.pf_teacher_review(text, uuid, text, text, text, int, text) from public;
grant execute on function public.pf_status(uuid, text, text) to anon, authenticated;
grant execute on function public.pf_submit(uuid, text, text, text, text, text) to anon, authenticated;
grant execute on function public.pf_teacher_list(text, text) to anon, authenticated;
grant execute on function public.pf_teacher_img(text, uuid, text, text) to anon, authenticated;
grant execute on function public.pf_teacher_review(text, uuid, text, text, text, int, text) to anon, authenticated;

-- 2026-11-30 (later): screenshot checks.
--  precheck    = what proof.html's instant check found on the student's device (OCR + green-dot check). AO: WELL 255,
--                Thunder Ridge, College of Southern Idaho, the green dot, and a WELL 255 row date inside the trimester.
--  check_note  = Grading Time's own look at the picture; reviewed_by = 'auto' when Grading Time approved/returned it,
--                'teacher' when Mr. Dopp did. Image Maker: anything is fine. Poster: must look hand-made.
-- Applied live as migration "proofs_checks": adds the 3 columns, pf_submit gets p_check jsonb default null
-- (old 6-argument version dropped), pf_status also returns first/last, pf_teacher_list returns the new columns,
-- pf_teacher_review sets reviewed_by = 'teacher'.
alter table public.proofs add column if not exists precheck jsonb, add column if not exists check_note text, add column if not exists reviewed_by text;
-- 2026-11-30 (later): pf_submit refuses item 'ao' unless p_check->>'ok' = 'true' (the screenshot passed the
-- on-device check). Orion: "Do not allow submissions until it passes the tests needed." Patched live.
-- 2026-11-30 (later): status 'exempt' + pf_exempt(p_teacher_pass, p_student_id, p_trimester, p_items text[]).
-- Mr. Dopp types the dashboard password on the student's Quest page (Start Here → "Mr. Dopp only: exempt this
-- student"). CSI/AO proofs are turned in only in the Start Here section on quest.html (proof_signup.js).
-- 2026-11-30 (later): CSI also needs a passing on-device check (pf_submit: p_item in ('ao', 'csi')). CSI check
-- (proof_signup.js): WELL 255, this trimester's term ("Trimester 2"), "Registered", and no pending step such as
-- "Parent Consent Needed". Tested on mock DualEnroll Status screens; Grading Time also cross-checks CSI's list.
-- 2026-11-30 (later): item 'personalities' (01 - 16 Personalities, 50 pts, due 2026-12-10, Schoology 8664748217) added
-- to _pf_items; pf_submit requires a passing check for it too. Check (proof.html): "Your personality type is", one of
-- the 16 type names, the letters (e.g. ESFP-A) matching that name, and the colourful character picture (>= 3% colour).
-- 2026-11-30 (later): link turn-ins. proofs.link; item 'psa' (kind "link", 20 - P.S.A. Video, 100 pts, due 2027-02-09,
-- Schoology 8664748860); pf_submit_link(sid, pin, tri, item, link, note) accepts YouTube links only; pf_status and
-- pf_teacher_list return link. Mr. Dopp watches and scores it on Proof Check (approve with a score out of 100).

-- 2026-12-08: students can see their own turned-in picture on proof.html ("See what I turned in"), CSI and AO included.
-- Returns null (never an error) on a wrong PIN so the failed try is kept: 5 misses in 15 minutes locks, same as sign-in.
-- Applied live as migration "proofs_student_sees_own_picture".
create or replace function public.pf_my_img(p_student_id uuid, p_pin_hash text, p_trimester text, p_item text)
returns text language plpgsql security definer set search_path = public as $$
declare k text := 'stu:' || coalesce(p_student_id::text, '');
begin
  if coalesce(p_pin_hash, '') !~ '^[0-9a-f]{64}$' or public._rl_blocked(k) then return null; end if;
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then
    if exists (select 1 from public.students s where s.id = p_student_id and s.trimester = p_trimester) then perform public._rl_fail(k); end if;
    return null;
  end if;
  return (select img from public.proofs where student_id = p_student_id and trimester = p_trimester and item = p_item);
end $$;
revoke all on function public.pf_my_img(uuid, text, text, text) from public;
grant execute on function public.pf_my_img(uuid, text, text, text) to anon, authenticated;

-- 2026-12-08: redo. CSI/AO can be replaced until approved (quest.html?redo=csi#su-csi). Approved work: the student asks
-- (pf_redo_ask), Mr. Dopp taps Return or Approve on Proof Check; any review clears the request (trigger).
-- Applied live as migration "proofs_redo_requests".
alter table public.proofs add column if not exists redo_reason text, add column if not exists redo_at timestamptz;

create or replace function public._pf_redo_clear() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status or new.reviewed_at is distinct from old.reviewed_at then
    new.redo_reason := null; new.redo_at := null;
  end if;
  return new;
end $$;
revoke all on function public._pf_redo_clear() from public, anon, authenticated;
drop trigger if exists pf_redo_clear on public.proofs;
create trigger pf_redo_clear before update on public.proofs for each row execute function public._pf_redo_clear();

create or replace function public.pf_status(p_student_id uuid, p_pin_hash text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_test boolean; v_first text; v_last text;
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  select class_code = 'TEST', display_name, last_name into v_test, v_first, v_last from public.students where id = p_student_id;
  return jsonb_build_object('today', (now() at time zone 'America/Denver')::date, 'test', v_test, 'first', v_first, 'last', v_last,
    'items', coalesce((select jsonb_agg(i || jsonb_build_object(
        'opens', ((i->>'due')::date - 21),
        'status', p.status, 'score', p.score, 'teacher_note', p.teacher_note, 'note', p.note,
        'submitted_at', p.submitted_at, 'has_img', p.img is not null, 'link', p.link,
        'redo_at', p.redo_at, 'redo_reason', p.redo_reason) order by ord)
      from jsonb_array_elements(public._pf_items(p_trimester)) with ordinality t(i, ord)
      left join public.proofs p on p.student_id = p_student_id and p.trimester = p_trimester and p.item = i->>'key'), '[]'::jsonb));
end $$;

create or replace function public.pf_teacher_list(p_teacher_pass text, p_trimester text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public._teacher_ok(p_teacher_pass) then raise exception 'not allowed'; end if;
  return jsonb_build_object('items', public._pf_items(p_trimester), 'proofs', coalesce((select jsonb_agg(jsonb_build_object(
      'student_id', p.student_id, 'first', s.display_name, 'last', s.last_name, 'class_code', s.class_code,
      'item', p.item, 'status', p.status, 'score', p.score, 'note', p.note, 'teacher_note', p.teacher_note,
      'precheck', p.precheck, 'link', p.link, 'check_note', p.check_note, 'reviewed_by', p.reviewed_by,
      'submitted_at', p.submitted_at, 'reviewed_at', p.reviewed_at, 'posted_score', p.posted_score,
      'redo_at', p.redo_at, 'redo_reason', p.redo_reason) order by p.submitted_at desc)
    from public.proofs p join public.students s on s.id = p.student_id
   where p.trimester = p_trimester and s.class_code <> 'TEST' and s.class_code not ilike 'VISITOR%'), '[]'::jsonb));
end $$;

create or replace function public.pf_redo_ask(p_student_id uuid, p_pin_hash text, p_trimester text, p_item text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._arcade_auth(p_student_id, p_pin_hash, p_trimester) then raise exception 'not signed in'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'Tell Mr. Dopp what went wrong (a few words).'; end if;
  update public.proofs set redo_reason = left(btrim(p_reason), 300), redo_at = now()
   where student_id = p_student_id and trimester = p_trimester and item = p_item and status = 'approved';
  if not found then raise exception 'Only approved work needs a redo request.'; end if;
  return public.pf_status(p_student_id, p_pin_hash, p_trimester);
end $$;
revoke all on function public.pf_redo_ask(uuid, text, text, text, text) from public;
grant execute on function public.pf_redo_ask(uuid, text, text, text, text) to anon, authenticated;

-- 2026-12-08: Image Maker = any image that represents the student (wording lives in proof.html). Applied live as migration
-- "imagemaker_checklist_and_tool_link": imagemaker counts on the checklist (_cl_start); table pf_tool_links(trimester, item, url),
-- no public access; pf_status returns tool_url to signed-in students (not the demo or visitors). The link itself is kept out of
-- this public repo. For T3, add a row for the new trimester.
create table if not exists public.pf_tool_links (
  trimester text not null, item text not null, url text not null, primary key (trimester, item));
alter table public.pf_tool_links enable row level security;
revoke all on public.pf_tool_links from public, anon, authenticated;
