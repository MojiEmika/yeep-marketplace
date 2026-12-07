// U03 แก้ไขโปรไฟล์ (ชื่อ แนะนำตัว รูปโปรไฟล์ สีพื้นหลัง)
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '../components/DialogHost';
import { Avatar, Button, Field, Icon, Notice } from '../components/ui';
import { useApp } from '../context/AppContext';
import { colors, font, radius, spacing } from '../theme';

const AVATAR_COLORS = ['#F2A541', '#8FB4FF', '#F6A9B8', '#4F6DD7', '#5B9A8B', '#C97B84', '#071943'];

export default function EditProfileScreen({ navigation }) {
  const { me, updateProfile } = useApp();
  const [name, setName] = useState(me?.name || '');
  const [bio, setBio] = useState(me?.bio || '');
  const [avatarColor, setAvatarColor] = useState(me?.avatarColor);
  // undefined = ไม่เปลี่ยนรูป, null = ลบรูป, object = รูปใหม่
  const [avatar, setAvatar] = useState(undefined);
  const [nameError, setNameError] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const previewUri = avatar === null ? null : avatar?.uri || me.avatarUrl;

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('ต้องการสิทธิ์เข้าถึงรูปภาพ', 'กรุณาอนุญาตการเข้าถึงคลังรูปในการตั้งค่าของเครื่อง');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled) {
      const a = result.assets[0];
      setAvatar({ uri: a.uri, base64: a.base64, mimeType: a.mimeType || 'image/jpeg' });
    }
  };

  const save = async () => {
    const n = name.trim();
    if (n.length < 2) {
      setNameError('ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร');
      return;
    }
    setSaving(true);
    setError(null);
    const r = await updateProfile({ name: n, bio: bio.trim(), avatarColor, avatar });
    setSaving(false);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    navigation.goBack();
  };

  return (
    <ScrollView style={{ backgroundColor: colors.cream }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={{ alignItems: 'center', marginBottom: spacing.xl }}>
        <Pressable onPress={pickPhoto} accessibilityRole="button" accessibilityLabel="เปลี่ยนรูปโปรไฟล์">
          <Avatar user={{ name: name || '?', avatarColor, avatarUrl: previewUri }} size={96} />
          <View style={styles.cameraBadge}>
            <Icon name="camera" size={16} color={colors.white} />
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
          <Button title="เลือกรูป" icon="image-outline" size="sm" variant="secondary" onPress={pickPhoto} />
          {previewUri ? (
            <Button title="ลบรูป" size="sm" variant="ghost" onPress={() => setAvatar(null)} style={{ marginLeft: spacing.sm }} />
          ) : null}
        </View>

        {!previewUri ? (
          <>
            <Text style={[font.small, { marginTop: spacing.lg }]}>หรือเลือกสีพื้นหลัง</Text>
            <View style={styles.colors}>
              {AVATAR_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setAvatarColor(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`สี ${c}`}
                  style={[styles.swatch, { backgroundColor: c }, avatarColor === c && styles.swatchOn]}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      <Field
        label="ชื่อที่แสดง"
        required
        value={name}
        onChangeText={(t) => {
          setName(t);
          setNameError(null);
        }}
        maxLength={30}
        error={nameError}
      />
      <Field
        label="แนะนำตัว"
        multiline
        maxLength={150}
        value={bio}
        onChangeText={setBio}
        placeholder="เช่น นัดรับแถวเรียนรวม 1 ได้"
        hint={`${bio.length}/150`}
      />
      <Field label="อีเมล" value={me.email} editable={false} hint="อีเมลที่ใช้เข้าสู่ระบบ เปลี่ยนไม่ได้" />

      {error ? <Notice tone="danger" icon="alert-circle-outline" text={error} style={{ marginBottom: spacing.lg }} /> : null}
      <Button title="บันทึก" onPress={save} loading={saving} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.navy,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colors: { flexDirection: 'row', marginTop: spacing.sm },
  swatch: { width: 30, height: 30, borderRadius: radius.pill, marginHorizontal: 5 },
  swatchOn: { borderWidth: 3, borderColor: colors.white, transform: [{ scale: 1.15 }] },
});
