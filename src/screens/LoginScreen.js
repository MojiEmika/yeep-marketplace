// A01–A03 เข้าสู่ระบบ / สมัครสมาชิกด้วยอีเมลและรหัสผ่าน
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Field, Icon, Logo } from '../components/ui';
import { useApp } from '../context/AppContext';
import { colors, font, radius, spacing } from '../theme';

export default function LoginScreen({ navigation }) {
  const { signIn, signUp } = useApp();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const isSignup = mode === 'signup';

  const validate = () => {
    const value = email.trim();
    if (!value) return 'กรุณากรอกอีเมล';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'รูปแบบอีเมลไม่ถูกต้อง';
    if (password.length < 6) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    if (isSignup && name.trim().length < 2) return 'ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร';
    if (isSignup && !agreed) return 'กรุณายอมรับข้อตกลงการใช้งานก่อน';
    return null;
  };

  const submit = async () => {
    const err = validate();
    setError(err);
    if (err) return;
    setLoading(true);
    const result = isSignup ? await signUp(email, password, name) : await signIn(email, password);
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    navigation.goBack();
  };

  const switchMode = (m) => {
    setMode(m);
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginVertical: spacing.xl }}>
          <Logo height={56} />
          <Text style={[font.small, { marginTop: spacing.sm, textAlign: 'center' }]}>
            Good Things Find New People{'\n'}ตลาดของมือสอง ซื้อขายแล้วนัดรับได้เลย
          </Text>
        </View>

        <View style={styles.tabs}>
          {[
            ['signin', 'เข้าสู่ระบบ'],
            ['signup', 'สมัครสมาชิก'],
          ].map(([id, label]) => (
            <Pressable key={id} style={[styles.tab, mode === id && styles.tabOn]} onPress={() => switchMode(id)}>
              <Text style={[styles.tabText, mode === id && styles.tabTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {isSignup ? (
          <Field label="ชื่อที่แสดง" placeholder="เช่น มินท์" value={name} onChangeText={setName} maxLength={30} />
        ) : null}
        <Field
          label="อีเมล"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setError(null);
          }}
        />
        <View>
          <Field
            label="รหัสผ่าน"
            placeholder="อย่างน้อย 6 ตัวอักษร"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setError(null);
            }}
            onSubmitEditing={submit}
          />
          <Pressable
            style={styles.eye}
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={8}
            accessibilityLabel={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
          >
            <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
          </Pressable>
        </View>

        {isSignup ? (
          <Pressable
            style={styles.consent}
            onPress={() => setAgreed(!agreed)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
              {agreed ? <Icon name="checkmark" size={16} color={colors.white} /> : null}
            </View>
            <Text style={[font.small, { flex: 1, color: colors.text }]}>
              ฉันยอมรับข้อตกลงการใช้งานและนโยบายความเป็นส่วนตัวของ yeep
            </Text>
          </Pressable>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Icon name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : null}

        <Button title={isSignup ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'} onPress={submit} loading={loading} style={{ marginTop: spacing.md }} />
        <Text style={[font.small, { textAlign: 'center', marginTop: spacing.lg }]}>
          {isSignup ? 'มีบัญชีแล้ว? ' : 'ยังไม่มีบัญชี? '}
          <Text style={{ color: colors.blue600, fontWeight: '700' }} onPress={() => switchMode(isSignup ? 'signin' : 'signup')}>
            {isSignup ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.creamDark,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: spacing.xl,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center' },
  tabOn: { backgroundColor: colors.white },
  tabText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.navy, fontWeight: '800' },
  eye: { position: 'absolute', right: spacing.lg, top: 40 },
  consent: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm / 2,
    borderWidth: 1.5,
    borderColor: colors.navy,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxOn: { backgroundColor: colors.navy },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  error: { color: colors.danger, fontSize: 13, marginLeft: spacing.sm, flex: 1 },
});
