import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';

const native = import.meta.env?.MODE === 'android';
export const notifyEndpoint = native ? 'https://cognitotext.vercel.app/api/notify' : '/api/notify';
const pushConfigured = native && import.meta.env.VITE_ANDROID_PUSH === 'true';
let alertsAllowed = false;
let registered = false;
let tokenRef;

export function handleBack(onBack) {
  if (!native) return;
  const listener = App.addListener('backButton', () => {
    if (!onBack()) App.minimizeApp();
  });
  return () => { listener.then(handle => handle.remove()); };
}

// Only notify about new incoming activity after the initial inbox snapshot.
export function hasIncomingMessage(previous, next, uid) {
  if (!previous) return false;
  return Object.entries(next).some(([peer, entry]) =>
    entry.from && entry.from !== uid && !entry.muted && entry.ts > (previous[peer]?.ts || 0)
  );
}

export function backgroundAlert(call = false) {
  if (!native || !alertsAllowed || registered || !document.hidden) return;
  LocalNotifications.schedule({ notifications: [{
    id: call ? 2 : 1, title: 'Stealth', body: call ? 'Incoming call' : 'New message'
  }] }).catch(() => {});
}

export function startAlerts(uid, db) {
  if (!native || !uid) return;
  let stopped = false;
  let listener;
  async function start() {
    let { display } = await LocalNotifications.checkPermissions();
    if (stopped) return;
    if (display === 'prompt') ({ display } = await LocalNotifications.requestPermissions());
    if (stopped || display !== 'granted') return;
    alertsAllowed = true;
    if (!pushConfigured) return;
    listener = await PushNotifications.addListener('registration', async ({ value }) => {
      if (stopped || !value) return;
      try {
        // Keep a stable slot per installation when FCM rotates its token.
        let slot = localStorage.getItem('stealth.fcmSlot');
        if (!slot) {
          slot = crypto.randomUUID();
          localStorage.setItem('stealth.fcmSlot', slot);
        }
        tokenRef = db.ref(`fcmTokens/${uid}/${slot}`);
        await tokenRef.set({ token: value });
        if (!stopped) registered = true;
      } catch { registered = false; }
    });
    if (stopped) return listener.remove();
    await PushNotifications.register();
  }
  start().catch(() => {});
  return () => {
    stopped = true;
    alertsAllowed = registered = false;
    listener?.remove();
  };
}

export async function clearAlerts() {
  if (!native) return;
  alertsAllowed = registered = false;
  const tasks = [LocalNotifications.removeAllDeliveredNotifications()];
  if (pushConfigured) tasks.push(PushNotifications.unregister(), tokenRef?.remove());
  tokenRef = undefined;
  await Promise.race([Promise.allSettled(tasks), new Promise(resolve => setTimeout(resolve, 2000))]);
}
