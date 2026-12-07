import 'server-only';

export * from './adapters.ts';
export { renderTemplate } from './templates.ts';
export { sendQueuedEmails } from './queue.ts';

export const showDevLinks = (): boolean =>
  process.env.AUTH_SHOW_DEV_LINKS === 'true' && process.env.NODE_ENV !== 'production';
