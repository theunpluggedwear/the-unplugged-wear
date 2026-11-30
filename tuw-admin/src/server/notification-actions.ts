'use server';

import { z } from 'zod';
import * as notifications from '@tuw/heart/modules/notifications';
import { guards } from './session';



// Alerts are personal: every staff member reads and clears their own.
const staff = true;

export const listNotificationsAction = guards.action({ staff, input: z.object({}) }, async ({ ctx }) => notifications.listNotifications(ctx.user!.id));

export const markNotificationReadAction = guards.action({ staff, input: z.object({ id: z.string().uuid() }) }, async ({ input, ctx }) => {
  await notifications.markNotificationRead(ctx.user!.id, input.id);
  return { ok: true };
});

export const markAllNotificationsReadAction = guards.action({ staff, input: z.object({}) }, async ({ ctx }) => {
  await notifications.markAllNotificationsRead(ctx.user!.id);
  return { ok: true };
});
