import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const NotificationCenterContext = createContext(null);
const STORAGE_PREFIX = 'swiftdrop_notifications_';
const SOUND_KEY = 'swiftdrop_sound_enabled';

const STATUS_TONES = {
  CREATED: 'success',
  DELIVERED: 'success',
  OUT_FOR_DELIVERY: 'warning',
  FAILED: 'error',
  CANCELLED: 'error',
};

const hasDesktopSupport = () => typeof window !== 'undefined' && 'Notification' in window;

const playChime = () => {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.frequency.value = 660; // Pitch in Hz (E5)
    gain.gain.value = 0.1;     // Volume (10%)

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.2); // Play for 0.2 seconds
  } catch {}
};


//for parcel tracking events
const formatParcelEvent = ({ trackingNumber, newStatus, event, note, courierName, failureReason }) => {
  const tone = STATUS_TONES[newStatus] || 'info';

  if (event === 'parcel.created') {
    return {
      title: `Parcel Booked: ${trackingNumber}`,
      message: 'Your delivery request was created and confirmed.',
      tone,
    };
  }

  if (event === 'parcel.assigned') {
    return {
      title: `Courier Assigned: ${trackingNumber}`,
      message: courierName
        ? `Courier ${courierName} is assigned to collect your parcel.`
        : 'A courier has been assigned to collect your package.',
      tone,
    };
  }

  const status = newStatus || 'UPDATED';
  const failedMsg = failureReason ? `Delivery attempt failed: ${failureReason}` : 'Delivery attempt unsuccessful.';

  return {
    title: `Parcel ${trackingNumber || 'Update'}: ${status}`,
    message: note || (newStatus === 'FAILED' ? failedMsg : `Status transitioned to ${status}`),
    tone,
  };
};

const safeStorage = {
  get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, val) => { try { localStorage.setItem(key, val); } catch (e) { console.error(e); } },
};

export const NotificationCenterProvider = ({ children }) => {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => safeStorage.get(SOUND_KEY) !== 'false');
  const [desktopPushEnabled, setDesktopPushEnabled] = useState(
    () => hasDesktopSupport() && Notification.permission === 'granted'
  );

  //Create unique key for user with the prefix
  const storageKey = user?.id ? `${STORAGE_PREFIX}${user.id}` : null;

  const updateNotifications = useCallback((updater) => {
    setNotifications((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (storageKey) safeStorage.set(storageKey, JSON.stringify(next));
      return next;
    });
  }, [storageKey]);

  // Load saved notifications or seed welcome alert
  useEffect(() => {
    if (!storageKey) return setNotifications([]);

    try {
      const stored = safeStorage.get(storageKey);
      if (stored) return setNotifications(JSON.parse(stored));
    } catch (e) {
      console.error('Failed to parse notifications', e);
    }

    updateNotifications([{
      id: 'notif-welcome',
      title: 'Welcome to SwiftDrop!',
      message: 'Your account is active. Track parcels and receive real-time delivery alerts here.',
      tone: 'info',
      timestamp: new Date().toISOString(),
      read: false,
      link: user.role === 'COURIER' ? '/courier' : '/customer',
    }]);
  }, [storageKey, user?.role, updateNotifications]);

  // Create and dispatch notifications across UI, audio, and OS desktop
  const notify = useCallback(({ title, message, tone = 'info', trackingNumber, link, showToast = true }) => {
    const item = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      message,
      tone,
      trackingNumber,
      link: link || (trackingNumber ? `/track/${trackingNumber}` : null),
      timestamp: new Date().toISOString(),
      read: false,
    };

    updateNotifications((prev) => [item, ...prev].slice(0, 50));
    if (showToast) addToast({ title, message, tone, duration: 6000 });
    if (soundEnabled) playChime();

    if (desktopPushEnabled && hasDesktopSupport() && document.visibilityState !== 'visible') {
      try {
        const n = new Notification(title, {
          body: message,
          icon: '/favicon.ico',
          tag: trackingNumber || 'swiftdrop-alert',
        });
        n.onclick = () => {
          window.focus();
          if (trackingNumber) window.location.href = `/track/${trackingNumber}`;
        };
      } catch (e) {
        console.warn('Desktop notification failed', e);
      }
    }

    return item;
  }, [updateNotifications, addToast, soundEnabled, desktopPushEnabled]);

  useEffect(() => {
  const isLocal = ['localhost', '127.0.0.1'].includes(window?.location?.hostname);
  const urls = [
    import.meta.env.VITE_NOTIFICATION_URL,
    isLocal && 'http://localhost:4005/api/v1/notifications/stream',
    '/notifications-api/api/v1/notifications/stream',
  ].filter(Boolean);

  let index = 0;
  let source = null;
  let closed = false;

  const isForCurrentUser = ({ recipientEmail }) => {
    const target = recipientEmail?.toLowerCase().trim();
    const current = user?.email?.toLowerCase().trim();
    return !target || !current || target === current || ['ADMIN'].includes(user?.role);
  };

  const handleMessage = ({ data: raw }) => {
    try {
      const data = JSON.parse(raw);
      if (!['PARCEL_NOTIFICATION', 'PARCEL_STATUS_UPDATE'].includes(data.type)) return;
      if (!isForCurrentUser(data)) return;

      notify({ ...formatParcelEvent(data), trackingNumber: data.trackingNumber, showToast: true });
    } catch (e) {
      console.error('SSE parse error', e);
    }
  };

  const connect = () => {
    if (closed || index >= urls.length) return;

    try {
      source = new EventSource(urls[index]);
      source.onmessage = handleMessage;
      source.onerror = () => {
        source?.close();
        if (!closed && ++index < urls.length) setTimeout(connect, 1000);
      };
    } catch (e) {
      console.warn('SSE connection failed', e);
    }
  };

  connect();
  return () => {
    closed = true;
    source?.close();
  };
}, [user, notify]);
  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      safeStorage.set(SOUND_KEY, String(next));
      if (next) playChime();
      return next;
    });
  };

  const requestDesktopPush = async () => {
    if (!hasDesktopSupport()) {
      alert('Your browser does not support desktop notifications.');
      return false;
    }
    try {
      const granted = (await Notification.requestPermission()) === 'granted';
      setDesktopPushEnabled(granted);
      if (granted) {
        new Notification('SwiftDrop Notifications Active', {
          body: 'You will now receive desktop delivery alerts.',
          icon: '/favicon.ico',
        });
        playChime();
      }
      return granted;
    } catch (e) {
      console.error('Desktop permission error', e);
      return false;
    }
  };

  return (
    <NotificationCenterContext.Provider
      value={{
        notifications,
        unreadCount: notifications.filter((n) => !n.read).length,
        notify,
        markAsRead: (id) => updateNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n))),
        markAllAsRead: () => updateNotifications((prev) => prev.map((n) => ({ ...n, read: true }))),
        clearAll: () => updateNotifications([]),
        soundEnabled,
        toggleSound,
        desktopPushEnabled,
        requestDesktopPush,
        playChime,
      }}
    >
      {children}
    </NotificationCenterContext.Provider>
  );
};
export const useNotificationCenter = () => {
  const ctx = useContext(NotificationCenterContext);
  if (!ctx) throw new Error('useNotificationCenter must be used within a NotificationCenterProvider');
  return ctx;
};