// สถานะทั้งแอป + การเชื่อมต่อ Supabase
// หน้าจอเรียกใช้ผ่าน useApp() — คำสั่งที่เขียนข้อมูลเป็น async และคืนค่า { ok, message }
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { categories, collections, conditions, tintFor } from '../data/constants';
import { friendlyError, supabase } from '../lib/supabase';
import { decodeBase64 } from '../utils/base64';

const AppContext = createContext(null);
const ACTIVE_MEETUP = ['requested', 'accepted'];
const BUCKET = 'listing-images';

// ---------- แปลงแถวจากฐานข้อมูล (snake_case) เป็นรูปแบบที่หน้าจอใช้ ----------
const toListing = (r, likes = 0) => ({
  id: r.id,
  sellerId: r.seller_id,
  title: r.title,
  price: r.price,
  categoryId: r.category,
  condition: r.condition,
  size: r.size || '',
  brand: r.brand || '',
  description: r.description || '',
  defects: r.defects || '',
  images: r.images || [],
  meetupSpotIds: r.meetup_spot_ids || [],
  customSpot: r.custom_spot || '',
  status: r.status,
  createdAt: r.created_at,
  likes,
  tint: tintFor(r.id),
});

const toProfile = (r, rating) => ({
  id: r.id,
  name: r.name,
  faculty: r.faculty || '',
  bio: r.bio || '',
  avatarColor: r.avatar_color || '#8FB4FF',
  avatarUrl: r.avatar_url || null,
  joinedAt: r.created_at,
  rating: rating ? Number(rating.rating) : 0,
  reviewCount: rating ? rating.review_count : 0,
});

const toMeetup = (r) => ({
  id: r.id,
  listingId: r.listing_id,
  buyerId: r.buyer_id,
  sellerId: r.seller_id,
  spotId: r.spot_id,
  customSpot: r.custom_spot || '',
  date: r.meet_date,
  time: r.meet_time,
  note: r.note || '',
  status: r.status,
  confirmedBy: [r.buyer_confirmed && r.buyer_id, r.seller_confirmed && r.seller_id].filter(Boolean),
  cancelReason: r.cancel_reason,
  cancelledBy: r.cancelled_by,
  createdAt: r.created_at,
});

const toMessage = (r) => ({
  id: r.id,
  threadId: r.thread_id,
  senderId: r.sender_id || 'system',
  text: r.body,
  meetupId: r.meetup_id,
  createdAt: r.created_at,
});

const toThread = (r, messages) => ({
  id: r.id,
  listingId: r.listing_id,
  buyerId: r.buyer_id,
  sellerId: r.seller_id,
  lastReadAt: { [r.buyer_id]: r.buyer_last_read_at, [r.seller_id]: r.seller_last_read_at },
  lastMessageAt: r.last_message_at,
  messages,
});

const toReview = (r) => ({
  id: r.id,
  meetupId: r.meetup_id,
  fromId: r.from_id,
  toId: r.to_id,
  rating: r.rating,
  text: r.body || '',
  createdAt: r.created_at,
});

const toNotification = (r) => ({
  id: r.id,
  title: r.title,
  body: r.body || '',
  target: r.target,
  read: r.read,
  createdAt: r.created_at,
});

const fail = (error) => ({ ok: false, message: friendlyError(error) });

export function AppProvider({ children }) {
  // ---------- บัญชี ----------
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const userId = session?.user?.id || null;
  const userEmail = session?.user?.email || '';
  const userIdRef = useRef(null);
  userIdRef.current = userId;

  // ---------- ข้อมูลสาธารณะ ----------
  const [profiles, setProfiles] = useState({});
  const [listings, setListings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [meetupSpots, setMeetupSpots] = useState([]);
  const [publicLoading, setPublicLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // ---------- ข้อมูลของผู้ใช้ที่ล็อกอิน ----------
  const [favorites, setFavorites] = useState([]);
  const [meetups, setMeetups] = useState([]);
  const [threads, setThreads] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [privateLoaded, setPrivateLoaded] = useState(false);

  // ========== โหลดข้อมูล ==========
  const loadListings = useCallback(async () => {
    const [{ data: rows, error }, { data: likeRows }] = await Promise.all([
      supabase.from('listings').select('*').order('created_at', { ascending: false }).limit(300),
      supabase.from('listing_like_counts').select('*'),
    ]);
    if (error) throw error;
    const likes = Object.fromEntries((likeRows || []).map((l) => [l.listing_id, l.likes]));
    setListings(rows.map((r) => toListing(r, likes[r.id])));
  }, []);

  const loadProfiles = useCallback(async () => {
    const [{ data: rows, error }, { data: ratings }, { data: reviewRows }] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('profile_ratings').select('*'),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(500),
    ]);
    if (error) throw error;
    const byUser = Object.fromEntries((ratings || []).map((r) => [r.user_id, r]));
    setProfiles(Object.fromEntries(rows.map((r) => [r.id, toProfile(r, byUser[r.id])])));
    setReviews((reviewRows || []).map(toReview));
  }, []);

  const loadPublic = useCallback(async () => {
    try {
      const { data: spots, error } = await supabase.from('meetup_spots').select('*').eq('active', true).order('sort');
      if (error) throw error;
      setMeetupSpots(spots);
      await Promise.all([loadListings(), loadProfiles()]);
      setLoadError(null);
    } catch (e) {
      setLoadError(friendlyError(e));
    } finally {
      setPublicLoading(false);
    }
  }, [loadListings, loadProfiles]);

  const loadPrivate = useCallback(async () => {
    if (!userIdRef.current) return;
    const [fav, mt, th, msg, nt] = await Promise.all([
      supabase.from('favorites').select('listing_id, created_at').order('created_at', { ascending: false }),
      supabase.from('meetups').select('*').order('created_at', { ascending: false }),
      supabase.from('threads').select('*').order('last_message_at', { ascending: false }),
      supabase.from('messages').select('*').order('created_at', { ascending: true }).limit(3000),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    if (!userIdRef.current) return; // ออกจากระบบระหว่างโหลด
    if (!fav.error) setFavorites(fav.data.map((f) => f.listing_id));
    if (!mt.error) setMeetups(mt.data.map(toMeetup));
    if (!th.error && !msg.error) {
      const byThread = {};
      msg.data.forEach((m) => {
        (byThread[m.thread_id] = byThread[m.thread_id] || []).push(toMessage(m));
      });
      setThreads(th.data.map((t) => toThread(t, byThread[t.id] || [])));
    }
    if (!nt.error) setNotifications(nt.data.map(toNotification));
    setPrivateLoaded(true);
  }, []);

  // โหลดซ้ำแบบหน่วงเวลา (กันโหลดถี่เกินเมื่อมีหลายเหตุการณ์ realtime ติดกัน)
  const reloadTimer = useRef(null);
  const scheduleReload = useCallback(() => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(() => {
      loadPrivate();
      loadListings().catch(() => {});
    }, 400);
  }, [loadPrivate, loadListings]);

  const refresh = useCallback(async () => {
    await Promise.all([loadPublic(), loadPrivate()]);
  }, [loadPublic, loadPrivate]);

  // ========== เริ่มต้น: session + ข้อมูลสาธารณะ ==========
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    loadPublic();
    return () => sub.subscription.unsubscribe();
  }, [loadPublic]);

  // ========== เมื่อล็อกอิน: โหลดข้อมูลส่วนตัว + ฟัง realtime ==========
  useEffect(() => {
    if (!userId) {
      setFavorites([]);
      setMeetups([]);
      setThreads([]);
      setNotifications([]);
      setPrivateLoaded(false);
      return undefined;
    }
    loadPrivate();
    loadProfiles().catch(() => {});
    const channel = supabase
      .channel(`yeep-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meetups' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threads' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, scheduleReload)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadPrivate, loadProfiles, scheduleReload]);

  // ========== ตัวช่วยดึงข้อมูล ==========
  const getUser = useCallback((id) => profiles[id], [profiles]);
  const getListing = useCallback((id) => listings.find((l) => l.id === id), [listings]);
  const getMeetup = useCallback((id) => meetups.find((m) => m.id === id), [meetups]);
  const getThread = useCallback((id) => threads.find((t) => t.id === id), [threads]);
  const getSpot = useCallback((id) => meetupSpots.find((s) => s.id === id), [meetupSpots]);
  const getCategory = useCallback((id) => categories.find((c) => c.id === id), []);
  const getCondition = useCallback((id) => conditions.find((c) => c.id === id), []);
  // ชื่อจุดนัดรับสำหรับแสดงผล (จุด "อื่นๆ" ใช้ข้อความที่ผู้ใช้ระบุ)
  const spotName = useCallback(
    (id, custom) => (id === 'other' ? custom || 'อื่นๆ' : meetupSpots.find((s) => s.id === id)?.name || 'จุดนัดรับ'),
    [meetupSpots],
  );

  const me = userId
    ? {
        ...(profiles[userId] || {
          id: userId,
          name: userEmail.split('@')[0],
          faculty: '',
          bio: '',
          avatarColor: '#8FB4FF',
          rating: 0,
          reviewCount: 0,
          joinedAt: new Date().toISOString(),
        }),
        email: userEmail,
      }
    : null;

  // ========== บัญชี ==========
  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    return error ? { ok: false, message: authError(error) } : { ok: true };
  };

  const signUp = async (email, password, name) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password });
    if (error) return { ok: false, message: authError(error) };
    if (!data.session) {
      return { ok: false, message: 'สมัครแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ' };
    }
    if (name?.trim()) {
      await supabase.from('profiles').update({ name: name.trim() }).eq('id', data.user.id);
    }
    await loadProfiles().catch(() => {});
    return { ok: true };
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const updateProfile = async (patch) => {
    const row = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.bio !== undefined) row.bio = patch.bio;
    if (patch.faculty !== undefined) row.faculty = patch.faculty;
    if (patch.avatarColor !== undefined) row.avatar_color = patch.avatarColor;
    try {
      // avatar: { uri, base64, mimeType } = รูปใหม่, null = ลบรูป, undefined = ไม่เปลี่ยน
      if (patch.avatar === null) row.avatar_url = null;
      else if (patch.avatar && typeof patch.avatar === 'object') {
        const [url] = await uploadImages([patch.avatar], 'avatar');
        row.avatar_url = url;
      }
    } catch (e) {
      return fail(e);
    }
    const { error } = await supabase.from('profiles').update(row).eq('id', userId);
    if (error) return fail(error);
    await loadProfiles().catch(() => {});
    return { ok: true };
  };

  // ========== ถูกใจ (อัปเดตหน้าจอทันที แล้วค่อยบันทึก) ==========
  const toggleFavorite = async (listingId) => {
    const liked = favorites.includes(listingId);
    const delta = liked ? -1 : 1;
    setFavorites((prev) => (liked ? prev.filter((id) => id !== listingId) : [listingId, ...prev]));
    setListings((prev) => prev.map((l) => (l.id === listingId ? { ...l, likes: Math.max(0, l.likes + delta) } : l)));
    const { error } = liked
      ? await supabase.from('favorites').delete().eq('user_id', userId).eq('listing_id', listingId)
      : await supabase.from('favorites').insert({ user_id: userId, listing_id: listingId });
    if (error) {
      setFavorites((prev) => (liked ? [listingId, ...prev] : prev.filter((id) => id !== listingId)));
      setListings((prev) => prev.map((l) => (l.id === listingId ? { ...l, likes: Math.max(0, l.likes - delta) } : l)));
      return fail(error);
    }
    return { ok: true };
  };

  // ========== ประกาศขาย ==========
  // images: string (URL เดิม) หรือ { uri, base64, mimeType } (รูปใหม่จากเครื่อง)
  const uploadImages = async (images, prefix = 'listing') => {
    const urls = [];
    for (let i = 0; i < images.length; i += 1) {
      const img = images[i];
      if (typeof img === 'string') {
        urls.push(img);
        continue;
      }
      const mime = img.mimeType || 'image/jpeg';
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
      const body = img.base64 ? decodeBase64(img.base64) : await (await fetch(img.uri)).arrayBuffer();
      const path = `${userId}/${prefix}-${Date.now()}-${i}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: mime, upsert: false });
      if (error) throw error;
      urls.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    }
    return urls;
  };

  const listingRow = (data, images) => ({
    title: data.title,
    price: data.price,
    category: data.categoryId,
    condition: data.condition,
    size: data.size || null,
    brand: data.brand || null,
    description: data.description || null,
    defects: data.defects || null,
    images,
    meetup_spot_ids: data.meetupSpotIds,
    custom_spot: data.meetupSpotIds.includes('other') ? data.customSpot?.trim() || null : null,
  });

  const createListing = async (data) => {
    try {
      const images = await uploadImages(data.images);
      const { data: row, error } = await supabase
        .from('listings')
        .insert({ ...listingRow(data, images), seller_id: userId })
        .select()
        .single();
      if (error) throw error;
      setListings((prev) => [toListing(row), ...prev]);
      return { ok: true, id: row.id };
    } catch (e) {
      return fail(e);
    }
  };

  const updateListing = async (id, data) => {
    try {
      const images = await uploadImages(data.images);
      const { data: row, error } = await supabase
        .from('listings')
        .update({ ...listingRow(data, images), updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      setListings((prev) => prev.map((l) => (l.id === id ? toListing(row, l.likes) : l)));
      return { ok: true };
    } catch (e) {
      return fail(e);
    }
  };

  // เปลี่ยนได้แค่ available ↔ paused (จองแล้ว/ขายแล้ว เปลี่ยนผ่านระบบนัดรับ)
  const setListingStatus = async (id, status) => {
    const { error } = await supabase.from('listings').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) return fail(error);
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    return { ok: true };
  };

  // ========== แชต ==========
  const openThreadForListing = async (listingId) => {
    const existing = threads.find((t) => t.listingId === listingId && t.buyerId === userId);
    if (existing) return { ok: true, threadId: existing.id };
    const { data, error } = await supabase.rpc('open_thread', { p_listing: listingId });
    if (error) return fail(error);
    await loadPrivate();
    return { ok: true, threadId: data };
  };

  const sendMessage = async (threadId, text) => {
    const body = text.trim();
    if (!body) return { ok: false };
    const { data, error } = await supabase
      .from('messages')
      .insert({ thread_id: threadId, sender_id: userId, body })
      .select()
      .single();
    if (error) return fail(error);
    const msg = toMessage(data);
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId && !t.messages.some((m) => m.id === msg.id) ? { ...t, messages: [...t.messages, msg] } : t)),
    );
    return { ok: true };
  };

  const markThreadRead = useCallback((threadId) => {
    const uid = userIdRef.current;
    if (!uid) return;
    const now = new Date().toISOString();
    setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, lastReadAt: { ...t.lastReadAt, [uid]: now } } : t)));
    supabase.rpc('mark_thread_read', { p_thread: threadId }).then(() => {});
  }, []);

  const isThreadUnread = (thread) => {
    if (!userId) return false;
    const last = thread.messages[thread.messages.length - 1];
    if (!last || last.senderId === userId) return false;
    const readAt = thread.lastReadAt?.[userId];
    return !readAt || new Date(last.createdAt) > new Date(readAt);
  };

  const myThreads = useMemo(
    () =>
      threads
        .filter((t) => t.buyerId === userId || t.sellerId === userId)
        .sort((a, b) => new Date(lastTime(b)) - new Date(lastTime(a))),
    [threads, userId],
  );

  // ========== นัดรับ (ทุกขั้นทำในฐานข้อมูลแบบ transaction) ==========
  const afterMeetupChange = async () => {
    await Promise.all([loadPrivate(), loadListings().catch(() => {})]);
  };

  const callMeetupRpc = async (fn, args) => {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) return fail(error);
    await afterMeetupChange();
    return { ok: true, data };
  };

  const requestMeetup = async ({ listingId, spotId, date, time, note, customSpot }) => {
    const r = await callMeetupRpc('request_meetup', {
      p_listing: listingId,
      p_spot: spotId,
      p_date: date,
      p_time: time,
      p_note: note || null,
      p_custom_spot: spotId === 'other' ? customSpot || null : null,
    });
    return r.ok ? { ok: true, meetupId: r.data } : r;
  };
  const acceptMeetup = (id) => callMeetupRpc('accept_meetup', { p_meetup: id });
  const declineMeetup = (id, reason) => callMeetupRpc('decline_meetup', { p_meetup: id, p_reason: reason || null });
  const cancelMeetup = (id, reason) => callMeetupRpc('cancel_meetup', { p_meetup: id, p_reason: reason });
  const confirmMeetup = (id) => callMeetupRpc('confirm_meetup', { p_meetup: id });

  const myActiveMeetupFor = (listingId) =>
    meetups.find((m) => m.listingId === listingId && m.buyerId === userId && ACTIVE_MEETUP.includes(m.status));

  const myMeetups = useMemo(
    () => meetups.filter((m) => m.buyerId === userId || m.sellerId === userId),
    [meetups, userId],
  );

  // ========== รีวิว / รายงาน ==========
  const hasReviewed = (meetupId) => reviews.some((r) => r.meetupId === meetupId && r.fromId === userId);
  const reviewsFor = (uid) => reviews.filter((r) => r.toId === uid);

  const submitReview = async ({ meetupId, rating, text }) => {
    const meetup = getMeetup(meetupId);
    if (!meetup) return { ok: false, message: 'ไม่พบนัดรับนี้' };
    const toId = meetup.buyerId === userId ? meetup.sellerId : meetup.buyerId;
    const { error } = await supabase
      .from('reviews')
      .insert({ meetup_id: meetupId, from_id: userId, to_id: toId, rating, body: text || null });
    if (error) return fail(error);
    await loadProfiles().catch(() => {});
    return { ok: true };
  };

  const submitReport = async ({ targetType, targetId, reason, detail }) => {
    const { data, error } = await supabase
      .from('reports')
      .insert({ reporter_id: userId, target_type: targetType, target_id: String(targetId), reason, detail: detail || null })
      .select('reference')
      .single();
    if (error) return fail(error);
    return { ok: true, reference: data.reference };
  };

  // ========== แจ้งเตือน ==========
  const markNotificationRead = async (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await supabase.from('notifications').update({ read: true }).eq('id', id);
  };
  const markAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
  };

  const unreadNotifications = userId ? notifications.filter((n) => !n.read).length : 0;
  const unreadChats = myThreads.filter(isThreadUnread).length;

  const value = {
    // สถานะ
    authReady,
    publicLoading,
    privateLoaded,
    loadError,
    // ข้อมูล
    me,
    isLoggedIn: !!userId,
    users: profiles,
    listings,
    favorites,
    notifications,
    myThreads,
    myMeetups,
    unreadNotifications,
    unreadChats,
    categories,
    collections,
    conditions,
    meetupSpots,
    // ตัวช่วย
    getUser,
    getListing,
    getMeetup,
    getThread,
    getSpot,
    getCategory,
    getCondition,
    spotName,
    isThreadUnread,
    myActiveMeetupFor,
    hasReviewed,
    reviewsFor,
    // คำสั่ง
    refresh,
    signIn,
    signUp,
    logout,
    updateProfile,
    toggleFavorite,
    createListing,
    updateListing,
    setListingStatus,
    openThreadForListing,
    sendMessage,
    markThreadRead,
    requestMeetup,
    acceptMeetup,
    declineMeetup,
    cancelMeetup,
    confirmMeetup,
    submitReview,
    submitReport,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function lastTime(thread) {
  const last = thread.messages[thread.messages.length - 1];
  return last ? last.createdAt : thread.lastMessageAt;
}

function authError(error) {
  const text = error?.message || '';
  if (/Invalid login credentials/i.test(text)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (/already registered|already exists/i.test(text)) return 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน';
  if (/Password should be at least/i.test(text)) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  if (/Email not confirmed/i.test(text)) return 'อีเมลนี้ยังไม่ได้ยืนยัน';
  if (/invalid.*email|Unable to validate email/i.test(text)) return 'รูปแบบอีเมลไม่ถูกต้อง';
  if (/rate limit/i.test(text)) return 'ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่';
  return friendlyError(error);
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp ต้องใช้ภายใน AppProvider');
  return ctx;
}

// ใช้ครอบการกระทำที่ต้องเข้าสู่ระบบก่อน เช่น ถูกใจ แชต ลงขาย นัดรับ
export function useRequireAuth(navigation) {
  const { isLoggedIn } = useApp();
  return (action) => {
    if (isLoggedIn) action();
    else navigation.navigate('Login');
  };
}
