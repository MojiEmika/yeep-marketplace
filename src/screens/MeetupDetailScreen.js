// รายละเอียดนัดรับ: ตอบรับ / ยกเลิก / ยืนยันส่งมอบ / รีวิว
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '../components/DialogHost';
import { ListingRow } from '../components/ListingCard';
import { Avatar, Button, Card, Chip, EmptyState, Icon, Notice, StatusBadge } from '../components/ui';
import { useApp } from '../context/AppContext';
import { cancelReasons } from '../data/constants';
import { colors, font, spacing } from '../theme';
import { formatDate, timeAgo } from '../utils/format';

const STEPS = [
  { id: 'requested', label: 'ผู้ซื้อส่งคำขอนัด' },
  { id: 'accepted', label: 'ผู้ขายตอบรับ สินค้าถูกจอง' },
  { id: 'met', label: 'พบกันและยืนยันการส่งมอบ' },
  { id: 'completed', label: 'ซื้อขายสำเร็จ' },
];

export default function MeetupDetailScreen({ navigation, route }) {
  const { meetupId } = route.params;
  const app = useApp();
  const { me, getMeetup, getListing, getUser, spotName } = app;
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState(null);
  const [busy, setBusy] = useState(false);

  const meetup = getMeetup(meetupId);
  if (!meetup && me && !app.privateLoaded) {
    return <ActivityIndicator color={colors.navy} style={{ marginTop: spacing.xxl }} />;
  }
  if (!meetup || !me || (meetup.buyerId !== me.id && meetup.sellerId !== me.id)) {
    return <EmptyState icon="help-circle-outline" title="ไม่พบนัดรับนี้" actionLabel="กลับ" onAction={() => navigation.goBack()} />;
  }

  const listing = getListing(meetup.listingId) || { id: meetup.listingId, title: 'สินค้า', price: 0, images: [], status: 'sold' };
  const isBuyer = meetup.buyerId === me.id;
  const otherId = isBuyer ? meetup.sellerId : meetup.buyerId;
  const other = getUser(otherId) || { id: otherId, name: 'ผู้ใช้' };
  const iConfirmed = meetup.confirmedBy.includes(me.id);
  const otherConfirmed = meetup.confirmedBy.includes(otherId);
  const closed = meetup.status === 'cancelled' || meetup.status === 'declined';

  const stepIndex =
    meetup.status === 'completed' ? 3 : meetup.status === 'accepted' ? (meetup.confirmedBy.length ? 2 : 1) : 0;

  // ทำงานกับฐานข้อมูล แล้วแจ้ง error ถ้ามี
  const run = async (action, failTitle) => {
    setBusy(true);
    const r = await action();
    setBusy(false);
    if (!r.ok) Alert.alert(failTitle, r.message);
    return r;
  };

  const accept = () => run(() => app.acceptMeetup(meetupId), 'ตอบรับไม่ได้');

  const decline = () =>
    Alert.alert('ปฏิเสธคำขอนัดรับ?', 'ผู้ซื้อจะได้รับแจ้งว่าคำขอถูกปฏิเสธ', [
      { text: 'ยกเลิก', style: 'cancel' },
      { text: 'ปฏิเสธ', style: 'destructive', onPress: () => run(() => app.declineMeetup(meetupId), 'ปฏิเสธไม่สำเร็จ') },
    ]);

  const confirmHandover = () =>
    Alert.alert(
      isBuyer ? 'ยืนยันว่าได้รับสินค้าแล้ว?' : 'ยืนยันว่าส่งมอบสินค้าแล้ว?',
      'กดยืนยันหลังเจอกันและตรวจของเรียบร้อยแล้วเท่านั้น',
      [
        { text: 'ยังไม่ใช่', style: 'cancel' },
        { text: 'ยืนยัน', onPress: () => run(() => app.confirmMeetup(meetupId), 'ยืนยันไม่สำเร็จ') },
      ],
    );

  const submitCancel = async () => {
    const r = await run(() => app.cancelMeetup(meetupId, reason), 'ยกเลิกไม่สำเร็จ');
    if (r.ok) setCancelling(false);
  };

  const openChat = () => {
    const thread = app.myThreads.find((t) => t.listingId === meetup.listingId && t.buyerId === meetup.buyerId);
    if (thread) navigation.navigate('Chat', { threadId: thread.id });
    else Alert.alert('ยังไม่มีห้องแชต', 'ลองดึงหน้าจอเพื่อรีเฟรชอีกครั้ง');
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 48 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={font.h2}>{isBuyer ? 'คุณเป็นผู้ซื้อ' : 'คุณเป็นผู้ขาย'}</Text>
        <StatusBadge status={meetup.status} type="meetup" />
      </View>
      <Text style={[font.tiny, { marginTop: 2 }]}>สร้างเมื่อ {timeAgo(meetup.createdAt)}</Text>

      <Card style={{ marginTop: spacing.lg }}>
        <ListingRow listing={listing} onPress={() => navigation.navigate('ListingDetail', { listingId: listing.id })} right={null} />
      </Card>

      <Card style={{ marginTop: spacing.md }}>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Icon name="calendar-outline" size={18} color={colors.blue600} />
          </View>
          <Text style={font.h3}>
            {formatDate(meetup.date)} · {meetup.time} น.
          </Text>
        </View>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Icon name="location-outline" size={18} color={colors.blue600} />
          </View>
          <Text style={[font.body, { flex: 1 }]}>{spotName(meetup.spotId, meetup.customSpot)}</Text>
        </View>
        {meetup.note ? (
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Icon name="chatbubble-outline" size={18} color={colors.blue600} />
            </View>
            <Text style={[font.small, { flex: 1, color: colors.text }]}>“{meetup.note}”</Text>
          </View>
        ) : null}
        <View style={styles.party}>
          <Avatar user={other} size={36} />
          <Text style={[font.body, { flex: 1, marginLeft: spacing.sm }]}>
            {isBuyer ? 'ผู้ขาย' : 'ผู้ซื้อ'}: {other.name}
          </Text>
          <Button size="sm" variant="secondary" title="แชต" onPress={openChat} />
        </View>
      </Card>

      {!closed ? (
        <Card style={{ marginTop: spacing.md }}>
          {STEPS.map((s, i) => (
            <View key={s.id} style={styles.step}>
              <View style={[styles.stepDot, i <= stepIndex && styles.stepDotDone]}>
                {i <= stepIndex ? (
                  <Icon name="checkmark" size={14} color={colors.white} />
                ) : (
                  <Text style={{ color: colors.white, fontSize: 11, fontWeight: '700' }}>{i + 1}</Text>
                )}
              </View>
              <Text style={[font.body, i > stepIndex && { color: colors.muted }]}>{s.label}</Text>
            </View>
          ))}
          {meetup.status === 'accepted' ? (
            <Text style={[font.small, { marginTop: spacing.sm }]}>
              คุณ{iConfirmed ? 'ยืนยันแล้ว ✓' : 'ยังไม่ยืนยัน'} · {other.name}{otherConfirmed ? 'ยืนยันแล้ว ✓' : 'ยังไม่ยืนยัน'}
            </Text>
          ) : null}
        </Card>
      ) : (
        <Notice
          tone="danger"
          icon="close-circle-outline"
          text={`${meetup.status === 'declined' ? 'คำขอถูกปฏิเสธ' : 'นัดถูกยกเลิก'}${meetup.cancelReason ? `: ${meetup.cancelReason}` : ''}`}
          style={{ marginTop: spacing.md }}
        />
      )}

      {/* ปุ่มตามบทบาทและสถานะ */}
      <View style={{ marginTop: spacing.lg }}>
        {meetup.status === 'requested' && !isBuyer ? (
          <>
            <Button title="ตอบรับนัด" onPress={accept} loading={busy} />
            <Button title="ปฏิเสธ" variant="danger" onPress={decline} style={{ marginTop: spacing.sm }} />
          </>
        ) : null}

        {meetup.status === 'requested' && isBuyer ? (
          <>
            <Notice icon="hourglass-outline" text="รอผู้ขายตอบรับ สินค้ายังไม่ถูกจองจนกว่าผู้ขายจะตอบรับ" />
            <Button title="ยกเลิกคำขอ" variant="danger" onPress={() => setCancelling(true)} style={{ marginTop: spacing.md }} />
          </>
        ) : null}

        {meetup.status === 'accepted' ? (
          <>
            <Button
              title={iConfirmed ? 'คุณยืนยันแล้ว รออีกฝ่าย' : isBuyer ? 'ได้รับสินค้าแล้ว' : 'ส่งมอบสินค้าแล้ว'}
              disabled={iConfirmed}
              onPress={confirmHandover}
            />
            {!iConfirmed ? (
              <Button title="ยกเลิกนัด" variant="danger" onPress={() => setCancelling(true)} style={{ marginTop: spacing.sm }} />
            ) : null}
          </>
        ) : null}

        {meetup.status === 'completed' ? (
          app.hasReviewed(meetupId) ? (
            <Notice icon="star-outline" text="คุณรีวิวการซื้อขายนี้แล้ว ขอบคุณที่ช่วยให้ชุมชนน่าเชื่อถือ" />
          ) : (
            <Button title={`⭐ รีวิว ${other.name}`} onPress={() => navigation.navigate('Review', { meetupId })} />
          )
        ) : null}

        {cancelling ? (
          <Card style={{ marginTop: spacing.md }}>
            <Text style={[font.h3, { marginBottom: spacing.sm }]}>เหตุผลที่ยกเลิก</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {cancelReasons.map((r) => (
                <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
              <Button title="ไม่ยกเลิก" variant="secondary" onPress={() => setCancelling(false)} style={{ flex: 1, marginRight: spacing.sm }} />
              <Button title="ยืนยันยกเลิก" disabled={!reason} loading={busy} onPress={submitCancel} style={{ flex: 1 }} />
            </View>
          </Card>
        ) : null}
      </View>

      {!closed ? (
        <Text
          style={[font.small, { color: colors.danger, marginTop: spacing.xl, textAlign: 'center' }]}
          onPress={() => navigation.navigate('Report', { targetType: 'user', targetId: otherId })}
        >
          มีปัญหากับ{other.name}? รายงานผู้ใช้
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  party: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.blue50,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.creamDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  stepDotDone: { backgroundColor: colors.success },
});
