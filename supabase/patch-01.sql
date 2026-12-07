-- =====================================================================
-- YeEP patch 01 — รันต่อจาก schema.sql (ไม่ลบข้อมูลเดิม รันซ้ำได้)
-- 1) ให้สิทธิ์แอปอ่าน/เขียนตาราง (แก้ "โหลดข้อมูลไม่สำเร็จ")
-- 2) รูปโปรไฟล์
-- 3) จุดนัดรับแบบใหม่ + "อื่นๆ" ระบุเอง
-- 4) แก้สมัครไม่ผ่านเมื่อชื่อหน้าอีเมลสั้นกว่า 2 ตัวอักษร
-- =====================================================================

-- ---------- 1) สิทธิ์ของแอป (RLS ยังคุมว่าใครเห็นแถวไหนเหมือนเดิม) ----------
grant usage on schema public to anon, authenticated;

grant select on public.profiles, public.meetup_spots, public.listings, public.reviews,
  public.listing_like_counts, public.profile_ratings to anon, authenticated;

grant update on public.profiles to authenticated;
grant insert, update, delete on public.listings to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select on public.threads, public.meetups to authenticated;
grant select, insert on public.messages to authenticated;
grant insert on public.reviews to authenticated;
grant select, insert on public.reports to authenticated;
grant select, update on public.notifications to authenticated;

-- ---------- 2) รูปโปรไฟล์ ----------
alter table public.profiles add column if not exists avatar_url text;

-- ---------- 3) จุดนัดรับ ----------
alter table public.listings add column if not exists custom_spot text check (char_length(custom_spot) <= 100);
alter table public.meetups add column if not exists custom_spot text check (char_length(custom_spot) <= 100);

update public.meetup_spots set active = false;
insert into public.meetup_spots (id, name, zone, sort, active) values
  ('s1', 'เรียนรวม 1', '', 1, true),
  ('s2', 'เรียนรวม 2', '', 2, true),
  ('s3', 'กาสะลอง', '', 3, true),
  ('s4', 'หอพักสุรนิเวศ', '', 4, true),
  ('other', 'อื่นๆ (ระบุเอง)', '', 99, true)
on conflict (id) do update set name = excluded.name, zone = excluded.zone, sort = excluded.sort, active = true;

-- ขอนัดรับ: รองรับจุด "อื่นๆ" พร้อมข้อความระบุสถานที่
drop function if exists public.request_meetup(uuid, text, date, text, text);
create or replace function public.request_meetup(
  p_listing uuid, p_spot text, p_date date, p_time text, p_note text default null, p_custom_spot text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_listing public.listings; v_meetup public.meetups; v_custom text;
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

  v_custom := case when p_spot = 'other'
                   then coalesce(nullif(trim(p_custom_spot), ''), v_listing.custom_spot)
                   else null end;
  if p_spot = 'other' and v_custom is null then raise exception 'YEEP_CUSTOM_SPOT_REQUIRED'; end if;

  insert into public.meetups (listing_id, buyer_id, seller_id, spot_id, custom_spot, meet_date, meet_time, note)
  values (p_listing, auth.uid(), v_listing.seller_id, p_spot, v_custom, p_date, p_time, nullif(trim(p_note), ''))
  returning * into v_meetup;

  perform public._yeep_system_message(v_meetup, 'ส่งคำขอนัดรับแล้ว');
  perform public._yeep_notify(v_listing.seller_id, 'มีคำขอนัดรับใหม่',
    'มีคนขอนัดรับ "' || v_listing.title || '"', jsonb_build_object('screen','MeetupDetail','params',jsonb_build_object('meetupId',v_meetup.id)));
  return v_meetup.id;
end;
$$;
revoke execute on function public.request_meetup(uuid, text, date, text, text, text) from public, anon;
grant execute on function public.request_meetup(uuid, text, date, text, text, text) to authenticated;

-- ---------- 4) ชื่อเริ่มต้นตอนสมัคร: กันอีเมลที่ชื่อสั้นกว่า 2 ตัวอักษร ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text := left(split_part(new.email, '@', 1), 30);
begin
  if char_length(v_name) < 2 then v_name := 'ผู้ใช้ ' || v_name; end if;
  insert into public.profiles (id, name) values (new.id, v_name);
  return new;
end;
$$;

-- ให้ API รู้จักคอลัมน์/ฟังก์ชันใหม่ทันที
notify pgrst, 'reload schema';

select 'YeEP patch 01 ready' as status;
