// แอนิเมชันพื้นฐานที่ใช้ทั้งแอป (ใช้ Animated ของ React Native — ทำงานทั้งมือถือและเว็บ)
// ถ้าผู้ใช้เปิด "ลดการเคลื่อนไหว" ในเครื่อง แอนิเมชันจะถูกปิดอัตโนมัติ
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View } from 'react-native';
import { colors, radius } from '../theme';

export const useNative = Platform.OS !== 'web';

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => {
    reduceMotion = !!v;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
  reduceMotion = !!v;
});
export const motionOff = () => reduceMotion;

// ค่อยๆ ปรากฏพร้อมเลื่อนขึ้นเล็กน้อย — ใส่ delay เพื่อให้ขึ้นทีละชิ้น (stagger)
export function FadeIn({ children, delay = 0, distance = 14, direction = 'up', duration = 380, style }) {
  const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: useNative,
    }).start();
  }, [progress, delay, duration]);

  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  const transform = direction === 'left' ? [{ translateX: offset }] : [{ translateY: offset }];
  return <Animated.View style={[style, { opacity: progress, transform }]}>{children}</Animated.View>;
}

// กดแล้วยุบลงนิดๆ แล้วเด้งกลับ (ใช้กับการ์ด รูป และปุ่มที่ไม่ใช่ Button)
// containerStyle = ขนาด/ตำแหน่งของตัวกด (เช่น width เป็น %) ส่วน style = หน้าตาของกล่องที่ยุบได้
export function PressableScale({ children, style, containerStyle, scaleTo = 0.97, onPress, disabled, ...rest }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: useNative, speed: 40, bounciness: v === 1 ? 8 : 0 }).start();
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      style={containerStyle}
      onPress={onPress}
      onPressIn={() => !reduceMotion && to(scaleTo)}
      onPressOut={() => to(1)}
    >
      {(state) => (
        <Animated.View style={[typeof style === 'function' ? style(state) : style, { transform: [{ scale }] }]}>
          {typeof children === 'function' ? children(state) : children}
        </Animated.View>
      )}
    </Pressable>
  );
}

// ลอยขึ้นลงช้าๆ แบบวนซ้ำ (ใช้กับลายตกแต่ง)
export function Float({ children, style, distance = 6, duration = 2600, rotate = 4 }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        Animated.timing(t, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, duration]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  const spin = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rotate}deg`] });
  return <Animated.View style={[style, { transform: [{ translateY }, { rotate: spin }] }]}>{children}</Animated.View>;
}

// เด้งขยายแล้วหด (ใช้ตอนกดถูกใจ)
export function usePop() {
  const scale = useRef(new Animated.Value(1)).current;
  const pop = () => {
    if (reduceMotion) return;
    scale.setValue(0.7);
    Animated.spring(scale, { toValue: 1, useNativeDriver: useNative, speed: 14, bounciness: 18 }).start();
  };
  return [scale, pop];
}

// กล่องสีเทากระพริบระหว่างโหลด (skeleton)
export function Skeleton({ style }) {
  const t = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 650, useNativeDriver: useNative }),
        Animated.timing(t, { toValue: 0.5, duration: 650, useNativeDriver: useNative }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return <Animated.View style={[{ backgroundColor: colors.creamDark, borderRadius: radius.md, opacity: t }, style]} />;
}

// การ์ดสินค้าแบบ skeleton สำหรับตอนกำลังโหลด
export function ListingSkeleton({ width }) {
  return (
    <View style={{ width, marginBottom: 12 }}>
      <Skeleton style={{ width, height: width * 1.05, borderRadius: radius.lg }} />
      <Skeleton style={{ width: width * 0.8, height: 12, marginTop: 10 }} />
      <Skeleton style={{ width: width * 0.4, height: 14, marginTop: 8 }} />
    </View>
  );
}

// ใช้ครอบหน้าจอทุกหน้าใน stack ให้เลื่อนเข้ามาจากขวานิดๆ ตอนเปิด
export function ScreenEnter({ children }) {
  const [p] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(p, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: useNative }).start();
  }, [p]);
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });
  return <Animated.View style={{ flex: 1, opacity: p, transform: [{ translateX }] }}>{children}</Animated.View>;
}
