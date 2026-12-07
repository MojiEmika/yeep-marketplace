// ตัวเชื่อมต่อ Supabase (ค่า URL และ key อ่านจากไฟล์ .env)
// ใช้ได้เฉพาะ publishable key เท่านั้น — ห้ามใส่ secret / service_role key ในแอป
import { createClient } from '@supabase/supabase-js';
import authStorage from './authStorage';

// publishable key เปิดเผยในแอปได้ (สิทธิ์จริงถูกคุมด้วย RLS ในฐานข้อมูล)
// ถ้าอยากย้ายไปไฟล์ .env ให้ตั้งชื่อตัวแปรตามด้านล่าง ค่าใน .env จะถูกใช้ก่อน
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://kysipaiqeojqygxtblyf.supabase.co';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable__LwC9-CNuGCLmNclrsiP4g_i3I14qnK';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: authStorage, // เก็บ session ไว้ในเครื่อง ปิดแอปแล้วไม่ต้องล็อกอินใหม่
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// แปลง error จากฐานข้อมูลเป็นข้อความภาษาไทย
const MESSAGES = {
  YEEP_LOGIN_REQUIRED: 'กรุณาเข้าสู่ระบบก่อน',
  YEEP_LISTING_NOT_FOUND: 'ไม่พบสินค้านี้',
  YEEP_OWN_LISTING: 'นี่เป็นสินค้าของคุณเอง',
  YEEP_NOT_AVAILABLE: 'สินค้านี้ถูกจองหรือขายไปแล้ว',
  YEEP_BAD_SPOT: 'จุดนัดรับนี้ผู้ขายไม่ได้เลือกไว้',
  YEEP_BAD_DATE: 'เลือกวันนัดได้ภายใน 14 วัน',
  YEEP_ALREADY_REQUESTED: 'คุณมีคำขอนัดรับสินค้านี้อยู่แล้ว',
  YEEP_NOT_ALLOWED: 'คุณไม่มีสิทธิ์ทำรายการนี้',
  YEEP_BAD_STATUS: 'สถานะนัดเปลี่ยนไปแล้ว ลองรีเฟรชอีกครั้ง',
  YEEP_ALREADY_CONFIRMED: 'มีการยืนยันส่งมอบแล้ว ยกเลิกไม่ได้',
  YEEP_CUSTOM_SPOT_REQUIRED: 'กรุณาระบุจุดนัดรับ',
};

export function friendlyError(error) {
  const text = error?.message || String(error || '');
  const code = Object.keys(MESSAGES).find((k) => text.includes(k));
  if (code) return MESSAGES[code];
  if (/rate limit/i.test(text)) return 'ขอรหัสบ่อยเกินไป รอสักครู่แล้วลองใหม่';
  if (/Network request failed/i.test(text)) return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้';
  if (/permission denied/i.test(text)) return 'ไม่มีสิทธิ์เข้าถึงข้อมูล (ตรวจว่ารัน patch-01.sql แล้ว)';
  // แสดงข้อความจริงต่อท้าย เพื่อให้หาสาเหตุได้ง่าย
  return text ? `เกิดข้อผิดพลาด (${text})` : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง';
}
