'use client';

import React, { createContext, useContext } from 'react';
import type { PublicSettings } from '@/server/settings';

const SiteSettingsContext = createContext<PublicSettings | null>(null);

export function SiteSettingsProvider({ settings, children }: { settings: PublicSettings; children: React.ReactNode }) {
  return <SiteSettingsContext.Provider value={settings}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings(): PublicSettings {
  const settings = useContext(SiteSettingsContext);
  if (!settings) throw new Error('useSiteSettings must be used inside SiteSettingsProvider');
  return settings;
}

export const rupeesLabel = (paise: number): string =>
  `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
