// กล่องข้อความยืนยันที่หน้าตาเหมือนกันทั้งมือถือและเว็บ
// ใช้แทน Alert ของ react-native (ซึ่งบนเว็บกดปุ่มไม่ได้)
// วิธีใช้: Alert.alert('หัวข้อ', 'ข้อความ', [{ text: 'ยกเลิก', style: 'cancel' }, { text: 'ตกลง', onPress }])
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, shadowMedium, spacing } from '../theme';

let show = null;
const queue = [];

export const Alert = {
  alert(title, message, buttons) {
    const dialog = { title, message, buttons: buttons?.length ? buttons : [{ text: 'ตกลง' }] };
    if (show) show(dialog);
    else queue.push(dialog);
  },
};

export function DialogHost() {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    show = setDialog;
    if (queue.length) setDialog(queue.shift());
    return () => {
      show = null;
    };
  }, []);

  const close = (button) => {
    setDialog(null);
    // รอให้กล่องปิดก่อน แล้วค่อยทำงานของปุ่ม (เผื่อปุ่มเปิดหน้าใหม่)
    if (button?.onPress) setTimeout(button.onPress, 50);
  };

  if (!dialog) return null;
  const cancel = dialog.buttons.find((b) => b.style === 'cancel');
  const actions = dialog.buttons.filter((b) => b.style !== 'cancel');
  const stacked = dialog.buttons.length > 2;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close(cancel)}>
      <Pressable style={styles.backdrop} onPress={() => cancel && close(cancel)}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={[font.h3, { textAlign: 'center' }]}>{dialog.title}</Text>
          {dialog.message ? <Text style={[font.small, styles.message]}>{dialog.message}</Text> : null}
          <View style={[styles.buttons, stacked && { flexDirection: 'column' }]}>
            {cancel && !stacked ? (
              <DialogButton button={cancel} onPress={() => close(cancel)} style={{ flex: 1, marginRight: spacing.sm }} />
            ) : null}
            {actions.map((b, i) => (
              <DialogButton
                key={b.text}
                button={b}
                primary={i === actions.length - 1}
                onPress={() => close(b)}
                style={stacked ? { marginBottom: spacing.sm } : { flex: 1 }}
              />
            ))}
            {cancel && stacked ? <DialogButton button={cancel} onPress={() => close(cancel)} /> : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DialogButton({ button, onPress, primary, style }) {
  const destructive = button.style === 'destructive';
  const cancel = button.style === 'cancel';
  const bg = destructive ? colors.danger : primary && !cancel ? colors.navy : colors.white;
  const fg = cancel || (!primary && !destructive) ? colors.navy : colors.white;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: bg, borderColor: destructive ? colors.danger : colors.navy }, pressed && { opacity: 0.8 }, style]}
    >
      <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{button.text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.cream,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadowMedium,
  },
  message: { textAlign: 'center', marginTop: spacing.sm, color: colors.text, lineHeight: 20 },
  buttons: { flexDirection: 'row', marginTop: spacing.xl },
  button: {
    minHeight: 46,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
});
