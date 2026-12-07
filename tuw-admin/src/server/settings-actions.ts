'use server';

import { z } from 'zod';
import * as settings from '@tuw/heart/modules/settings';
import { SETTING_KEYS, settingsSchemas } from '@tuw/heart/modules/settings';
import { updateProvider } from '@tuw/heart/integrations/registry';
import { guards } from './session';
import { refreshStorefront } from './storefront-cache';



export const saveSettingsAction = guards.action({ permission: 'settings.manage', input: settingsSchemas.save }, async ({ input, ctx }) => {
  const result = await settings.updateSettings(input.group, input.values, ctx.user!.id);
  
  const touchesStorefront = result.changed.some((k) => SETTING_KEYS[k].public);
  const storefront = touchesStorefront ? await refreshStorefront([settings.SETTINGS_TAG]) : null;
  return { ...result, storefront };
});

export const updateProviderAction = guards.action(
  {
    permission: 'settings.manage',
    input: z.object({ slug: z.string().min(1).max(30), isActive: z.boolean().optional(), environment: z.enum(['sandbox', 'live']).optional() }),
  },
  async ({ input, ctx }) => updateProvider(input.slug, { ...(input.isActive !== undefined ? { isActive: input.isActive } : {}), ...(input.environment !== undefined ? { environment: input.environment } : {}) }, ctx.user!.id),
);
