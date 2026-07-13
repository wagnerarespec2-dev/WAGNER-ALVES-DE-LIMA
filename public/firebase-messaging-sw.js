// Firebase Cloud Messaging Service Worker
// This file must be served from the root of the site (e.g., https://yourdomain.com/firebase-messaging-sw.js)

importScripts('https://www.gstatic.com/firebasejs/10.14.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.0/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker
// Note: These credentials are synchronized from the applet configuration
firebase.initializeApp({
  apiKey: "AIzaSyAwkltpx7MAvduo25EQO9OWDcPp3wdyBlY",
  authDomain: "gen-lang-client-0356327504.firebaseapp.com",
  projectId: "gen-lang-client-0356327504",
  storageBucket: "gen-lang-client-0356327504.firebasestorage.app",
  messagingSenderId: "122131394249",
  appId: "1:122131394249:web:02ab95c2f06304e60c6718"
});

// Retrieve an instance of Firebase Cloud Messaging
const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message: ', payload);

  const notificationTitle = payload.notification?.title || 'Novo Alerta Técnico';
  const notificationOptions = {
    body: payload.notification?.body || 'Você possui uma nova atualização de serviço.',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    data: payload.data || {},
    tag: payload.data?.tag || 'fcm-notification-tag',
    renotify: true
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
