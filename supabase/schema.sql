-- Run once in Supabase: SQL Editor > New query > paste > Run
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  wedding_date date not null,
  city text not null default 'Rawalpindi',
  budget numeric not null default 0 check (budget >= 0),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))
);
create table public.members (
  user_id uuid primary key references auth.users on delete cascade,
  wedding_id uuid not null references public.weddings on delete cascade,
  role text not null check (role in ('bride','groom')),
  name text not null,
  unique (wedding_id, role)
);

create function public.my_wedding() returns uuid language sql stable security definer set search_path = public as
$$ select wedding_id from members where user_id = auth.uid() $$;
create function public.my_role() returns text language sql stable security definer set search_path = public as
$$ select role from members where user_id = auth.uid() $$;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null default public.my_wedding() references public.weddings on delete cascade,
  name text not null,
  date date
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null default public.my_wedding() references public.weddings on delete cascade,
  event_id uuid references public.events on delete set null,
  title text not null,
  owner text not null default 'both' check (owner in ('bride','groom','both')),
  private boolean not null default false,
  due date,
  cost numeric not null default 0 check (cost >= 0),
  done boolean not null default false,
  created_by uuid not null default auth.uid()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null default public.my_wedding() references public.weddings on delete cascade,
  query text not null,
  title text not null,
  price text,
  shop text,
  address text,
  url text not null check (url ~* '^https?://'),
  image text check (image ~* '^https?://'),
  saved boolean not null default false,
  checked_at timestamptz not null default now()
);
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings on delete cascade,
  query text not null,
  created_at timestamptz not null default now()
);
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null default public.my_wedding() references public.weddings on delete cascade,
  from_user uuid not null default auth.uid(),
  title text not null,
  note text,
  link text check (link ~* '^https?://'),
  image text check (image ~* '^https?://'),
  photo_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','changes')),
  created_at timestamptz not null default now()
);
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  approval_id uuid not null references public.approvals on delete cascade,
  user_id uuid not null default auth.uid(),
  body text not null,
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null,
  body text not null,
  dedupe text unique,
  pushed_at timestamptz,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subscription jsonb not null
);

-- Joining goes through these two functions only
create function public.create_wedding(p_date date, p_role text, p_name text, p_city text) returns void
language plpgsql security definer set search_path = public as $$
declare w uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into weddings (wedding_date, city) values (p_date, p_city) returning id into w;
  insert into members values (auth.uid(), w, p_role, p_name);
  insert into events (wedding_id, name, date) values (w,'Mehndi',p_date - 1), (w,'Baraat',p_date), (w,'Walima',p_date + 1);
end $$;

create function public.join_wedding(p_code text, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare w uuid; r text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into w from weddings where invite_code = upper(trim(p_code)) for update;
  if w is null then raise exception 'Invite code not found'; end if;
  if (select count(*) from members where wedding_id = w) >= 2 then raise exception 'This wedding already has a bride and groom'; end if;
  select case when exists (select 1 from members where wedding_id = w and role='bride') then 'groom' else 'bride' end into r;
  insert into members values (auth.uid(), w, r, p_name);
end $$;

alter table weddings enable row level security;
alter table members enable row level security;
alter table events enable row level security;
alter table tasks enable row level security;
alter table products enable row level security;
alter table searches enable row level security;
alter table approvals enable row level security;
alter table comments enable row level security;
alter table notifications enable row level security;
alter table push_subscriptions enable row level security;

create policy w_read on weddings for select using (id = my_wedding());
create policy w_edit on weddings for update using (id = my_wedding()) with check (id = my_wedding());
create policy m_read on members for select using (wedding_id = my_wedding());
create policy e_all on events for all using (wedding_id = my_wedding()) with check (wedding_id = my_wedding());
create policy t_all on tasks for all
  using (wedding_id = my_wedding() and (created_by = auth.uid() or (not private and owner in (my_role(),'both'))))
  with check (wedding_id = my_wedding() and (created_by = auth.uid() or (not private and owner in (my_role(),'both'))));
create policy p_all on products for all using (wedding_id = my_wedding()) with check (wedding_id = my_wedding());
create policy a_read on approvals for select using (wedding_id = my_wedding());
create policy a_add on approvals for insert with check (wedding_id = my_wedding() and from_user = auth.uid() and status = 'pending');
create policy a_del on approvals for delete using (from_user = auth.uid());
-- only the partner can decide
create policy a_decide on approvals for update using (wedding_id = my_wedding() and from_user <> auth.uid())
  with check (wedding_id = my_wedding() and from_user <> auth.uid());
revoke update on approvals from authenticated;
grant update (status) on approvals to authenticated;
create policy c_read on comments for select using (exists (select 1 from approvals a where a.id = approval_id));
create policy c_add on comments for insert with check (user_id = auth.uid() and exists (select 1 from approvals a where a.id = approval_id));
create policy n_read on notifications for select using (user_id = auth.uid());
create policy n_mark on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy s_all on push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Alerts created by the database, so the app cannot forge them
create function public.notify_partner(p_wedding uuid, p_title text, p_body text) returns void
language sql security definer set search_path = public as
$$ insert into notifications (user_id, title, body)
   select user_id, p_title, p_body from members where wedding_id = p_wedding and user_id is distinct from auth.uid() $$;
revoke execute on function public.notify_partner(uuid,text,text) from public, anon, authenticated;

create function public.on_approval() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform notify_partner(new.wedding_id, 'Approval needed', new.title);
  elsif new.status <> old.status then perform notify_partner(new.wedding_id,
    case new.status when 'approved' then 'Approved' when 'rejected' then 'Rejected' else 'Changes requested' end, new.title);
  end if;
  return new;
end $$;
create trigger approval_alert after insert or update on approvals for each row execute function on_approval();

create function public.on_comment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform notify_partner((select wedding_id from approvals where id = new.approval_id), 'New comment', left(new.body, 120));
  return new;
end $$;
create trigger comment_alert after insert on comments for each row execute function on_comment();

-- Daily reminders (called by the cron route with the service key)
create function public.queue_due_reminders() returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, dedupe)
  select m.user_id,
    case when t.due < (now() at time zone 'Asia/Karachi')::date then 'Task overdue' else 'Task due soon' end,
    t.title || ' (' || to_char(t.due,'DD Mon') || ')',
    t.id || ':' || m.user_id || ':' || t.due || ':' || (t.due < (now() at time zone 'Asia/Karachi')::date)
  from tasks t join members m on m.wedding_id = t.wedding_id
    and ((t.private and m.user_id = t.created_by) or (not t.private and t.owner in (m.role,'both')))
  where not t.done and t.due <= (now() at time zone 'Asia/Karachi')::date + 2
  on conflict (dedupe) do nothing
$$;
revoke execute on function public.queue_due_reminders() from public, anon, authenticated;

-- Private photo storage, one folder per wedding
insert into storage.buckets (id, name, public) values ('photos','photos',false) on conflict do nothing;
create policy photo_read on storage.objects for select using (bucket_id='photos' and (storage.foldername(name))[1] = public.my_wedding()::text);
create policy photo_add on storage.objects for insert with check (bucket_id='photos' and (storage.foldername(name))[1] = public.my_wedding()::text);
