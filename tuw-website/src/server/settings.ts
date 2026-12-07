import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getPublicSettings, fallbackPublicSettings, SETTINGS_TAG, type PublicSettings } from '@tuw/heart/modules/settings';

export type { PublicSettings };

export async function getStorefrontSettings(): Promise<PublicSettings> {
  'use cache';
  cacheTag(SETTINGS_TAG);
  try {
    const settings = await getPublicSettings();
    cacheLife('hours');
    return settings;
  } catch (error) {
    console.error('[settings] falling back to defaults:', (error as Error).message);
    cacheLife('minutes');
    return fallbackPublicSettings();
  }
}
