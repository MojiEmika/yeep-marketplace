// ค่าคงที่ของแอป (หมวด สภาพ เวลา เหตุผล ฯลฯ) — ข้อมูลจริงอยู่ใน Supabase

export const categories = [
  { id: 'clothing', name: 'เสื้อผ้า', icon: 'shirt-outline' },
  { id: 'books', name: 'หนังสือ/ชีท', icon: 'book-outline' },
  { id: 'electronics', name: 'อิเล็กทรอนิกส์', icon: 'laptop-outline' },
  { id: 'dorm', name: 'ของใช้ในหอ', icon: 'bed-outline' },
  { id: 'sports', name: 'กีฬา', icon: 'football-outline' },
  { id: 'beauty', name: 'ความงาม', icon: 'sparkles-outline' },
  { id: 'others', name: 'อื่นๆ', icon: 'cube-outline' },
];

export const conditions = [
  { id: 'like_new', name: 'เหมือนใหม่' },
  { id: 'good', name: 'สภาพดี' },
  { id: 'fair', name: 'มีตำหนิเล็กน้อย' },
  { id: 'used', name: 'ผ่านการใช้งานมาก' },
];

// คอลเลกชันแนะนำบนหน้าแรก — กดแล้วไปหน้าค้นหาพร้อมตัวกรอง
export const collections = [
  { id: 'under300', title: 'ต่ำกว่า ฿300', subtitle: 'ของดีราคาเบา', icon: 'pricetag-outline', bg: '#FFE3E8', params: { maxPrice: '300' } },
  { id: 'dorm', title: 'ย้ายหอ', subtitle: 'ของใช้ครบจบ', icon: 'bed-outline', bg: '#CFE0FF', params: { categoryId: 'dorm' } },
  { id: 'exam', title: 'ชีทสอบ', subtitle: 'ส่งต่อรุ่นน้อง', icon: 'book-outline', bg: '#F3EBDD', params: { categoryId: 'books' } },
];

export const timeSlots = ['08:00', '10:00', '12:00', '13:00', '15:00', '16:30', '17:30', '19:00'];

export const reportReasons = {
  listing: ['สินค้าต้องห้าม', 'ของปลอม/ละเมิดลิขสิทธิ์', 'ข้อมูลหรือรูปไม่ตรงความจริง', 'สแปม/ลงซ้ำ', 'อื่นๆ'],
  user: ['ไม่มาตามนัด', 'พฤติกรรมไม่เหมาะสม', 'หลอกลวง', 'แอบอ้างเป็นคนอื่น', 'อื่นๆ'],
};

export const cancelReasons = ['ติดธุระ ไปไม่ได้', 'เปลี่ยนใจ', 'ตกลงราคากันไม่ได้', 'อีกฝ่ายไม่ตอบ', 'อื่นๆ'];

const TINTS = ['#D6E0F0', '#F3E3C3', '#DDEEE6', '#E4E1F2', '#F6DCE0', '#E2EEDC', '#FBF0D2', '#EFE6D4', '#DCE6EF'];

// สีพื้นหลังประจำสินค้า (ใช้ตอนยังไม่มีรูป) — คำนวณจาก id ให้ได้สีเดิมทุกครั้ง
export function tintFor(id = '') {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}
