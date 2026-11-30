'use client';

const EVENT = 'tuw:notifications-changed';
const CHANNEL = 'tuw-admin-notifications';

let channel: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  channel ??= new BroadcastChannel(CHANNEL);
  return channel;
}

export function announceNotificationsChanged(): void {
  window.dispatchEvent(new Event(EVENT)); // this tab
  try { getChannel()?.postMessage('changed'); } catch { /* channel closed */ } // other tabs
}

export function onNotificationsChanged(handler: () => void): () => void {
  window.addEventListener(EVENT, handler);
  const ch = getChannel();
  const onMessage = () => handler();
  ch?.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener(EVENT, handler);
    ch?.removeEventListener('message', onMessage);
  };
}
