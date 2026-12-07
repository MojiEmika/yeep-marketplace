-- =====================================================================
-- YeEP Marketplace — โครงฐานข้อมูล Supabase
-- วิธีใช้: Supabase Dashboard → SQL Editor → New query → วางไฟล์นี้ทั้งหมด → Run
-- รันซ้ำได้ (สคริปต์จะลบของเดิมแล้วสร้างใหม่ — ข้อมูลในตารางจะหายด้วย)
-- =====================================================================

-- ---------- ล้างของเดิม (กรณีรันซ้ำ) ----------
drop trigger if exists yeep_check_email on auth.users;
drop function if exists public.check_university_email();
drop function if exists public.is_allowed_email(text);
drop trigger if exists yeep_on_new_user on auth.users;
drop view if exists public.profile_ratings;
drop view if exists public.listing_like_counts;
drop table if exists public.reports cascade;
drop table if exists public.reviews cascade;
drop table if exists public.notifications cascade;
drop table if exists public.messages cascade;
drop table if exists public.meetups cascade;
drop table if exists public.threads cascade;
drop table if exists public.favorites cascade;
drop table if exists public.listings cascade;
drop table if exists public.meetup_spots cascade;
drop table if exists public.profiles cascade;

-- =====================================================================
-- 1) ตาราง
-- =====================================================================

-- โปรไฟล์ผู้ใช้ (1 แถวต่อ 1 บัญชี สร้างอัตโนมัติตอนสมัคร)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 30),
  faculty text,
  bio text check (char_length(bio) <= 150),
  avatar_color text default '#8FB4FF',
  created_at timestamptz not null default now()
);

-- จุดนัดรับในมหาวิทยาลัย (แอดมินเป็นคนกำหนด)
create table public.meetup_spots (
  id text primary key,
  name text not null,
  zone text not null,
  sort int not null default 0,
  active boolean not null default true
);

-- ประกาศขาย
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 5 and 80),
  price int not null check (price between 1 and 100000),
  category text not null check (category in ('clothing','books','electronics','dorm','sports','beauty','others')),
  condition text not null check (condition in ('like_new','good','fair','used')),
  size text,
  brand text,
  description text check (char_length(description) <= 1000),
  defects text,
  images text[] not null default '{}',
  meetup_spot_ids text[] not null check (cardinality(meetup_spot_ids) >= 1),
  status text not null default 'available' check (status in ('available','reserved','sold','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_status_created_idx on public.listings (status, created_at desc);
create index listings_seller_idx on public.listings (seller_id);

-- รายการที่ถูกใจ
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ห้องแชต: 1 ห้องต่อ (สินค้า, ผู้ซื้อ)
create table public.threads (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  buyer_last_read_at timestamptz not null default now(),
  seller_last_read_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);

-- นัดรับ: requested → accepted → completed (หรือ declined / cancelled)
create table public.meetups (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  spot_id text not null references public.meetup_spots (id),
  meet_date date not null,
  meet_time text not null,
  note text check (char_length(note) <= 200),
  status text not null default 'requested' check (status in ('requested','accepted','completed','declined','cancelled')),
  buyer_confirmed boolean not null default false,
  seller_confirmed boolean not null default false,
  cancel_reason text,
  cancelled_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index meetups_buyer_idx on public.meetups (buyer_id);
create index meetups_seller_idx on public.meetups (seller_id);
-- ผู้ซื้อ 1 คนมีคำขอที่ยังไม่จบได้แค่ 1 รายการต่อสินค้า
create unique index meetups_one_active_per_buyer
  on public.meetups (listing_id, buyer_id) where status in ('requested','accepted');
-- สินค้า 1 ชิ้นมีนัดที่ตอบรับแล้วได้แค่ 1 นัด
create unique index meetups_one_accepted_per_listing
  on public.meetups (listing_id) where status = 'accepted';

-- ข้อความ (sender_id = null คือข้อความระบบ)
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  meetup_id uuid references public.meetups (id) on delete set null,
  created_at timestamptz not null default now()
);
create index messages_thread_idx on public.messages (thread_id, created_at);

-- รีวิว (รีวิวได้หลังนัดสำเร็จ คนละ 1 ครั้งต่อนัด)
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  meetup_id uuid not null references public.meetups (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text check (char_length(body) <= 300),
  created_at timestamptz not null default now(),
  unique (meetup_id, from_id)
);
create index reviews_to_idx on public.reviews (to_id);

-- รายงานปัญหา (ผู้ถูกรายงานมองไม่เห็น)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('listing','user')),
  target_id text not null,
  reason text not null,
  detail text check (char_length(detail) <= 500),
  reference text not null default ('YP' || upper(substr(md5(random()::text), 1, 6))),
  status text not null default 'open' check (status in ('open','reviewing','closed')),
  created_at timestamptz not null default now()
);

-- การแจ้งเตือนในแอป
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text,
  target jsonb,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- จำนวนคนถูกใจต่อประกาศ (ไม่เปิดเผยว่าใครกดถูกใจ)
create view public.listing_like_counts as
  select listing_id, count(*)::int as likes from public.favorites group by listing_id;

-- คะแนนเฉลี่ยของผู้ใช้
create view public.profile_ratings with (security_invoker = true) as
  select to_id as user_id, round(avg(rating)::numeric, 1) as rating, count(*)::int as review_count
  from public.reviews group by to_id;

-- =====================================================================
-- 2) ข้อมูลเริ่มต้น: จุดนัดรับ (แก้ชื่อให้ตรงกับสถานที่จริงได้)
-- =====================================================================
insert into public.meetup_spots (id, name, zone, sort) values
  ('s1', 'หน้าอาคารเรียนรวม 1', 'โซนอาคารเรียน', 1),
  ('s2', 'หน้าอาคารเรียนรวม 2', 'โซนอาคารเรียน', 2),
  ('s3', 'หน้าศูนย์บรรณสารฯ (ห้องสมุด)', 'โซนอาคารเรียน', 3),
  ('s4', 'โรงอาหารกลาง', 'โซนโรงอาหาร', 4),
  ('s5', 'หน้าหอพักสุรนิเวศ', 'โซนหอพัก', 5),
  ('s6', 'อาคารกิจการนักศึกษา', 'โซนกิจกรรม', 6);

-- =====================================================================
-- 3) บัญชีผู้ใช้: สมัครด้วยอีเมลอะไรก็ได้ + สร้างโปรไฟล์อัตโนมัติ
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(split_part(new.email, '@', 1), 30));
  return new;
end;
$$;

create trigger yeep_on_new_user
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- 4) Row Level Security (ใครอ่าน/เขียนอะไรได้)
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.meetup_spots enable row level security;
alter table public.listings enable row level security;
alter table public.favorites enable row level security;
alter table public.threads enable row level security;
alter table public.meetups enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;

-- โปรไฟล์: ทุกคน (รวม Guest) ดูได้, แก้ได้เฉพาะของตัวเอง
create policy "profiles_read_all" on public.profiles for select using (true);
create policy "profiles_update_own" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- จุดนัดรับ: ทุกคนดูได้
create policy "spots_read_all" on public.meetup_spots for select using (true);

-- ประกาศ: ทุกคนดูประกาศที่ไม่ได้ปิดไว้ได้, เจ้าของดูของตัวเองได้ทั้งหมด
create policy "listings_read" on public.listings for select
  using (status <> 'paused' or seller_id = auth.uid());
create policy "listings_insert_own" on public.listings for insert to authenticated
  with check (seller_id = auth.uid() and status = 'available');
-- เจ้าของแก้ได้เฉพาะตอนพร้อมขาย/ปิดไว้ และเปลี่ยนสถานะได้แค่ available ↔ paused
-- (จองแล้ว / ขายแล้ว เปลี่ยนผ่านฟังก์ชันนัดรับเท่านั้น)
create policy "listings_update_own" on public.listings for update to authenticated
  using (seller_id = auth.uid() and status in ('available','paused'))
  with check (seller_id = auth.uid() and status in ('available','paused'));
create policy "listings_delete_own" on public.listings for delete to authenticated
  using (seller_id = auth.uid() and status in ('available','paused'));

-- ถูกใจ: เห็นและจัดการได้เฉพาะของตัวเอง (จำนวนถูกใจดูจาก view listing_like_counts)
create policy "favorites_read_own" on public.favorites for select to authenticated using (user_id = auth.uid());
create policy "favorites_insert_own" on public.favorites for insert to authenticated
  with check (user_id = auth.uid());
create policy "favorites_delete_own" on public.favorites for delete to authenticated
  using (user_id = auth.uid());

-- ห้องแชต: เห็นได้เฉพาะคนในห้อง (สร้าง/อัปเดตผ่านฟังก์ชัน)
create policy "threads_read_participants" on public.threads for select to authenticated
  using (auth.uid() in (buyer_id, seller_id));

-- ข้อความ: คนในห้องอ่านได้, ส่งได้เฉพาะในนามตัวเอง
create policy "messages_read_participants" on public.messages for select to authenticated
  using (exists (select 1 from public.threads t
                 where t.id = thread_id and auth.uid() in (t.buyer_id, t.seller_id)));
create policy "messages_insert_own" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid() and meetup_id is null
    and exists (select 1 from public.threads t
                where t.id = thread_id and auth.uid() in (t.buyer_id, t.seller_id))
  );

-- นัดรับ: เห็นได้เฉพาะผู้ซื้อ/ผู้ขาย (เปลี่ยนสถานะผ่านฟังก์ชันเท่านั้น)
create policy "meetups_read_participants" on public.meetups for select to authenticated
  using (auth.uid() in (buyer_id, seller_id));

-- รีวิว: ทุกคนอ่านได้, เขียนได้หลังนัดสำเร็จและต้องเป็นคู่กรณีในนัดนั้น
create policy "reviews_read_all" on public.reviews for select using (true);
create policy "reviews_insert_after_meetup" on public.reviews for insert to authenticated
  with check (
    from_id = auth.uid()
    and exists (
      select 1 from public.meetups m
      where m.id = meetup_id and m.status = 'completed'
        and ((m.buyer_id = auth.uid() and to_id = m.seller_id)
          or (m.seller_id = auth.uid() and to_id = m.buyer_id))
    )
  );

-- รายงาน: ส่งได้, เห็นเฉพาะของตัวเอง
create policy "reports_insert_own" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy "reports_read_own" on public.reports for select to authenticated
  using (reporter_id = auth.uid());

-- แจ้งเตือน: เห็นและกดอ่านได้เฉพาะของตัวเอง
create policy "notifications_read_own" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- 5) ฟังก์ชัน (RPC) — ทำงานแบบ transaction กันจองซ้ำ
--    เรียกจากแอปด้วย supabase.rpc('ชื่อฟังก์ชัน', { ... })
-- =====================================================================

-- ตัวช่วยภายใน: ข้อความระบบในห้องแชตของนัด + แจ้งเตือน
create or replace function public._yeep_system_message(p_meetup public.meetups, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare v_thread uuid;
begin
  insert into public.threads (listing_id, buyer_id, seller_id)
  values (p_meetup.listing_id, p_meetup.buyer_id, p_meetup.seller_id)
  on conflict (listing_id, buyer_id) do nothing;

  select id into v_thread from public.threads
  where listing_id = p_meetup.listing_id and buyer_id = p_meetup.buyer_id;

  insert into public.messages (thread_id, sender_id, body, meetup_id)
  values (v_thread, null, p_text, p_meetup.id);
  update public.threads set last_message_at = now() where id = v_thread;
end;
$$;

create or replace function public._yeep_notify(p_user uuid, p_title text, p_body text, p_target jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, target) values (p_user, p_title, p_body, p_target);
$$;

-- เปิดห้องแชตกับผู้ขาย (ถ้ามีอยู่แล้วคืนห้องเดิม)
create or replace function public.open_thread(p_listing uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_listing public.listings; v_id uuid;
begin
  if auth.uid() is null then raise exception 'YEEP_LOGIN_REQUIRED'; end if;
  select * into v_listing from public.listings where id = p_listing;
  if not found then raise exception 'YEEP_LISTING_NOT_FOUND'; end if;
  if v_listing.seller_id = auth.uid() then raise exception 'YEEP_OWN_LISTING'; end if;

  insert into public.threads (listing_id, buyer_id, seller_id)
  values (p_listing, auth.uid(), v_listing.seller_id)
  on conflict (listing_id, buyer_id) do nothing;

  select id into v_id from public.threads where listing_id = p_listing and buyer_id = auth.uid();
  return v_id;
end;
$$;

-- กดอ่านห้องแชตแล้ว
create or replace function public.mark_thread_read(p_thread uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.threads set
    buyer_last_read_at  = case when buyer_id  = auth.uid() then now() else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = auth.uid() then now() else seller_last_read_at end
  where id = p_thread and auth.uid() in (buyer_id, seller_id);
end;
$$;

-- อัปเดตเวลาข้อความล่าสุดของห้อง (ใช้เรียงกล่องข้อความ)
create or replace function public._yeep_touch_thread()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.threads set last_message_at = new.created_at where id = new.thread_id;
  return new;
end;
$$;
create trigger yeep_touch_thread after insert on public.messages
  for each row execute function public._yeep_touch_thread();

-- ผู้ซื้อขอนัดรับ
create or replace function public.request_meetup(p_listing uuid, p_spot text, p_date date, p_time text, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_listing public.listings; v_meetup public.meetups;
begin
  if auth.uid() is null then raise exception 'YEEP_LOGIN_REQUIRED'; end if;
  select * into v_listing from public.listings where id = p_listing for update;
  if not found then raise exception 'YEEP_LISTING_NOT_FOUND'; end if;
  if v_listing.seller_id = auth.uid() then raise exception 'YEEP_OWN_LISTING'; end if;
  if v_listing.status <> 'available' then raise exception 'YEEP_NOT_AVAILABLE'; end if;
  if not (p_spot = any (v_listing.meetup_spot_ids)) then raise exception 'YEEP_BAD_SPOT'; end if;
  if p_date < current_date or p_date > current_date + 14 then raise exception 'YEEP_BAD_DATE'; end if;
  if exists (select 1 from public.meetups where listing_id = p_listing and buyer_id = auth.uid()
             and status in ('requested','accepted')) then
    raise exception 'YEEP_ALREADY_REQUESTED';
  end if;

  insert into public.meetups (listing_id, buyer_id, seller_id, spot_id, meet_date, meet_time, note)
  values (p_listing, auth.uid(), v_listing.seller_id, p_spot, p_date, p_time, nullif(trim(p_note), ''))
  returning * into v_meetup;

  perform public._yeep_system_message(v_meetup, 'ส่งคำขอนัดรับแล้ว');
  perform public._yeep_notify(v_listing.seller_id, 'มีคำขอนัดรับใหม่',
    'มีคนขอนัดรับ "' || v_listing.title || '"', jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',v_meetup.id)));
  return v_meetup.id;
end;
$$;

-- ผู้ขายตอบรับ: สินค้าเป็น "จองแล้ว" และคำขออื่นถูกปฏิเสธอัตโนมัติ
create or replace function public.accept_meetup(p_meetup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_meetup public.meetups; v_listing public.listings; r public.meetups;
begin
  select * into v_meetup from public.meetups where id = p_meetup for update;
  if not found or v_meetup.seller_id <> auth.uid() then raise exception 'YEEP_NOT_ALLOWED'; end if;
  if v_meetup.status <> 'requested' then raise exception 'YEEP_BAD_STATUS'; end if;

  select * into v_listing from public.listings where id = v_meetup.listing_id for update;
  if v_listing.status <> 'available' then raise exception 'YEEP_NOT_AVAILABLE'; end if;

  update public.listings set status = 'reserved', updated_at = now() where id = v_listing.id;
  update public.meetups set status = 'accepted', updated_at = now() where id = p_meetup
    returning * into v_meetup;
  perform public._yeep_system_message(v_meetup, 'ผู้ขายตอบรับนัดแล้ว');
  perform public._yeep_notify(v_meetup.buyer_id, 'ผู้ขายตอบรับนัดแล้ว',
    '"' || v_listing.title || '" ' || to_char(v_meetup.meet_date, 'DD/MM') || ' ' || v_meetup.meet_time || ' น.',
    jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',v_meetup.id)));

  for r in select * from public.meetups
           where listing_id = v_listing.id and status = 'requested' and id <> p_meetup
  loop
    update public.meetups set status = 'declined', cancel_reason = 'ผู้ขายตอบรับคำขอของคนอื่นแล้ว', updated_at = now()
      where id = r.id;
    perform public._yeep_system_message(r, 'คำขอถูกปฏิเสธ: ผู้ขายตอบรับคำขอของคนอื่นแล้ว');
    perform public._yeep_notify(r.buyer_id, 'คำขอนัดรับไม่สำเร็จ',
      '"' || v_listing.title || '" ถูกจองโดยคนอื่นแล้ว', jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',r.id)));
  end loop;
end;
$$;

-- ผู้ขายปฏิเสธคำขอ
create or replace function public.decline_meetup(p_meetup uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_meetup public.meetups;
begin
  select * into v_meetup from public.meetups where id = p_meetup for update;
  if not found or v_meetup.seller_id <> auth.uid() then raise exception 'YEEP_NOT_ALLOWED'; end if;
  if v_meetup.status <> 'requested' then raise exception 'YEEP_BAD_STATUS'; end if;
  update public.meetups set status = 'declined', cancel_reason = coalesce(p_reason, 'ผู้ขายปฏิเสธคำขอ'), updated_at = now()
    where id = p_meetup returning * into v_meetup;
  perform public._yeep_system_message(v_meetup, 'ผู้ขายปฏิเสธคำขอนัดรับ');
  perform public._yeep_notify(v_meetup.buyer_id, 'คำขอนัดรับถูกปฏิเสธ', v_meetup.cancel_reason,
    jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',v_meetup.id)));
end;
$$;

-- ยกเลิกนัด (ผู้ซื้อยกเลิกคำขอ หรือฝ่ายใดก็ได้ยกเลิกนัดที่ตอบรับแล้ว)
create or replace function public.cancel_meetup(p_meetup uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_meetup public.meetups; v_other uuid;
begin
  select * into v_meetup from public.meetups where id = p_meetup for update;
  if not found or auth.uid() not in (v_meetup.buyer_id, v_meetup.seller_id) then raise exception 'YEEP_NOT_ALLOWED'; end if;
  if v_meetup.status = 'requested' and auth.uid() <> v_meetup.buyer_id then raise exception 'YEEP_NOT_ALLOWED'; end if;
  if v_meetup.status not in ('requested','accepted') then raise exception 'YEEP_BAD_STATUS'; end if;
  if v_meetup.buyer_confirmed or v_meetup.seller_confirmed then raise exception 'YEEP_ALREADY_CONFIRMED'; end if;

  if v_meetup.status = 'accepted' then
    update public.listings set status = 'available', updated_at = now() where id = v_meetup.listing_id;
  end if;
  update public.meetups set status = 'cancelled', cancel_reason = p_reason, cancelled_by = auth.uid(), updated_at = now()
    where id = p_meetup returning * into v_meetup;

  v_other := case when auth.uid() = v_meetup.buyer_id then v_meetup.seller_id else v_meetup.buyer_id end;
  perform public._yeep_system_message(v_meetup, 'ยกเลิกนัดแล้ว: ' || p_reason);
  perform public._yeep_notify(v_other, 'นัดรับถูกยกเลิก', p_reason,
    jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',v_meetup.id)));
end;
$$;

-- ยืนยันส่งมอบ/ได้รับของ — ครบทั้งสองฝ่ายแล้วสินค้าเป็น "ขายแล้ว"
create or replace function public.confirm_meetup(p_meetup uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_meetup public.meetups;
begin
  select * into v_meetup from public.meetups where id = p_meetup for update;
  if not found or auth.uid() not in (v_meetup.buyer_id, v_meetup.seller_id) then raise exception 'YEEP_NOT_ALLOWED'; end if;
  if v_meetup.status <> 'accepted' then raise exception 'YEEP_BAD_STATUS'; end if;

  update public.meetups set
    buyer_confirmed  = buyer_confirmed  or (auth.uid() = buyer_id),
    seller_confirmed = seller_confirmed or (auth.uid() = seller_id),
    updated_at = now()
  where id = p_meetup returning * into v_meetup;

  if v_meetup.buyer_confirmed and v_meetup.seller_confirmed then
    update public.meetups set status = 'completed', updated_at = now() where id = p_meetup returning * into v_meetup;
    update public.listings set status = 'sold', updated_at = now() where id = v_meetup.listing_id;
    perform public._yeep_system_message(v_meetup, 'ซื้อขายสำเร็จ อย่าลืมรีวิวกันนะ');
    perform public._yeep_notify(v_meetup.buyer_id, 'ซื้อขายสำเร็จ', 'ให้คะแนนผู้ขายได้เลย',
      jsonb_build_object('screen','Review','params',jsonb_build_object('meetupId',v_meetup.id)));
    perform public._yeep_notify(v_meetup.seller_id, 'ซื้อขายสำเร็จ', 'ให้คะแนนผู้ซื้อได้เลย',
      jsonb_build_object('screen','Review','params',jsonb_build_object('meetupId',v_meetup.id)));
  end if;
  return v_meetup.status;
end;
$$;

-- สิทธิ์เรียกฟังก์ชัน: เฉพาะผู้ที่ล็อกอินแล้ว
revoke execute on function public._yeep_system_message(public.meetups, text) from public, anon, authenticated;
revoke execute on function public._yeep_notify(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.open_thread(uuid) from public, anon;
revoke execute on function public.mark_thread_read(uuid) from public, anon;
revoke execute on function public.request_meetup(uuid, text, date, text, text) from public, anon;
revoke execute on function public.accept_meetup(uuid) from public, anon;
revoke execute on function public.decline_meetup(uuid, text) from public, anon;
revoke execute on function public.cancel_meetup(uuid, text) from public, anon;
revoke execute on function public.confirm_meetup(uuid) from public, anon;
grant execute on function public.open_thread(uuid) to authenticated;
grant execute on function public.mark_thread_read(uuid) to authenticated;
grant execute on function public.request_meetup(uuid, text, date, text, text) to authenticated;
grant execute on function public.accept_meetup(uuid) to authenticated;
grant execute on function public.decline_meetup(uuid, text) to authenticated;
grant execute on function public.cancel_meetup(uuid, text) to authenticated;
grant execute on function public.confirm_meetup(uuid) to authenticated;

-- =====================================================================
-- 6) Storage: เก็บรูปสินค้า (อัปโหลดได้เฉพาะในโฟลเดอร์ของตัวเอง)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = true, file_size_limit = 5242880;

drop policy if exists "listing_images_read" on storage.objects;
drop policy if exists "listing_images_upload_own" on storage.objects;
drop policy if exists "listing_images_delete_own" on storage.objects;

create policy "listing_images_read" on storage.objects for select
  using (bucket_id = 'listing-images');
create policy "listing_images_upload_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "listing_images_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- 7) Realtime: แชต นัดรับ และแจ้งเตือนอัปเดตทันที
-- =====================================================================
do $$
begin
  begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.meetups; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.threads; exception when duplicate_object then null; end;
end $$;

-- เสร็จแล้ว
select 'YeEP schema ready' as status;
