// บนเว็บ แอปแสดงเป็นคอลัมน์กว้างไม่เกิน MAX_APP_WIDTH ตรงกลางจอ (หน้าตาเหมือนมือถือ)
import { Platform, useWindowDimensions } from 'react-native';

export const MAX_APP_WIDTH = 480;

export function useAppWidth() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' ? Math.min(width, MAX_APP_WIDTH) : width;
}
