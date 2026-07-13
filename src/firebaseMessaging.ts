import { getMessaging, isSupported, getToken, onMessage, MessagePayload } from 'firebase/messaging';
import { app } from './firebase';

// Key for storage
const FCM_TOKEN_KEY = 'lifeos_fcm_token';
const NOTIFICATION_SETTINGS_KEY = 'lifeos_notification_settings';
const NOTIFICATION_LOG_KEY = 'lifeos_notification_log';

export interface NotificationLogEntry {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  type: 'appointment' | 'maintenance' | 'system';
  read: boolean;
}

export interface NotificationSettings {
  newAppointments: boolean;
  upcomingMaintenance: boolean;
  alertIntervalDays: number; // e.g. 30 days
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  newAppointments: true,
  upcomingMaintenance: true,
  alertIntervalDays: 30
};

// In-app callback registry for displaying visual toasts
type ToastCallback = (title: string, body: string, type: 'appointment' | 'maintenance' | 'system') => void;
const toastCallbacks = new Set<ToastCallback>();

export function subscribeToInAppNotifications(callback: ToastCallback) {
  toastCallbacks.add(callback);
  return () => {
    toastCallbacks.delete(callback);
  };
}

// Save a notification to local log
export function logNotification(title: string, body: string, type: 'appointment' | 'maintenance' | 'system'): NotificationLogEntry {
  const newEntry: NotificationLogEntry = {
    id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    title,
    body,
    timestamp: new Date().toISOString(),
    type,
    read: false
  };

  try {
    const existing = localStorage.getItem(NOTIFICATION_LOG_KEY);
    const logs: NotificationLogEntry[] = existing ? JSON.parse(existing) : [];
    logs.unshift(newEntry);
    // Keep only the last 100 entries
    localStorage.setItem(NOTIFICATION_LOG_KEY, JSON.stringify(logs.slice(0, 100)));
  } catch (err) {
    console.error("Failed to log notification locally:", err);
  }

  // Trigger in-app toast callbacks
  toastCallbacks.forEach(cb => cb(title, body, type));

  return newEntry;
}

// Get stored logs
export function getNotificationLogs(): NotificationLogEntry[] {
  try {
    const existing = localStorage.getItem(NOTIFICATION_LOG_KEY);
    return existing ? JSON.parse(existing) : [];
  } catch (err) {
    return [];
  }
}

// Clear logs
export function clearNotificationLogs() {
  localStorage.removeItem(NOTIFICATION_LOG_KEY);
}

// Mark all as read
export function markAllNotificationsAsRead() {
  try {
    const logs = getNotificationLogs();
    const updated = logs.map(l => ({ ...l, read: true }));
    localStorage.setItem(NOTIFICATION_LOG_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error("Failed to mark notifications as read:", err);
  }
}

// Get/save settings
export function getNotificationSettings(): NotificationSettings {
  try {
    const stored = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
    return stored ? JSON.parse(stored) : DEFAULT_NOTIFICATION_SETTINGS;
  } catch (err) {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

export function saveNotificationSettings(settings: NotificationSettings) {
  localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(settings));
}

// Register service worker and request token
export async function initializeFCM(vapidKey?: string): Promise<{ token: string | null; error: string | null }> {
  try {
    const supported = await isSupported();
    if (!supported) {
      return { token: null, error: "Firebase Cloud Messaging não é suportado neste navegador." };
    }

    if (!('Notification' in window)) {
      return { token: null, error: "Notificações do sistema não são suportadas neste navegador." };
    }

    // Check current permission
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission !== 'granted') {
      return { token: null, error: "Permissão para receber notificações foi recusada pelo usuário." };
    }

    const messaging = getMessaging(app);

    // Register our service worker explicitly to ensure it works in Vite dev setup
    let registration: ServiceWorkerRegistration | undefined;
    try {
      registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
        scope: '/'
      });
      console.log('FCM Service Worker registered successfully:', registration);
    } catch (swErr: any) {
      console.warn("FCM Service Worker registration failed (common in sandboxed iframes):", swErr);
    }

    // Attempt to get token
    // If no custom VAPID key is provided, try to request without it or guide user.
    const tokenOptions: { vapidKey?: string; serviceWorkerRegistration?: ServiceWorkerRegistration } = {};
    if (vapidKey) {
      tokenOptions.vapidKey = vapidKey;
    }
    if (registration) {
      tokenOptions.serviceWorkerRegistration = registration;
    }

    const token = await getToken(messaging, tokenOptions);
    if (token) {
      localStorage.setItem(FCM_TOKEN_KEY, token);
      
      // Setup foreground message handler
      onMessage(messaging, (payload: MessagePayload) => {
        console.log("Foreground FCM message received:", payload);
        const title = payload.notification?.title || "Novo Alerta FCM";
        const body = payload.notification?.body || "Mensagem recebida com sucesso.";
        logNotification(title, body, 'system');
      });

      return { token, error: null };
    } else {
      return { token: null, error: "Nenhum token FCM pôde ser obtido. Verifique suas credenciais de VAPID no Firebase." };
    }

  } catch (err: any) {
    console.error("FCM Initialization Error:", err);
    return { token: null, error: err.message || "Erro desconhecido ao inicializar o FCM." };
  }
}

// Retrieve current FCM token from local storage
export function getSavedFCMToken(): string | null {
  return localStorage.getItem(FCM_TOKEN_KEY);
}

// Simulate triggering a local/system notification
export function triggerNotification(title: string, body: string, type: 'appointment' | 'maintenance' | 'system' = 'system') {
  // Always log locally and trigger in-app toast
  logNotification(title, body, type);

  // If permission is granted, also try sending browser system notification
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/favicon.ico'
      });
    } catch (err) {
      console.warn("System Notification could not be displayed directly (likely inside a sandbox iframe). Falling back to in-app notification.");
    }
  }
}
