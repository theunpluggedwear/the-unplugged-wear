'use client';

import { createContext, use, useContext, type ReactNode } from 'react';

export type PaymentConfig = {
  provider: string;
  available: boolean;
  live: boolean;
  testMode: boolean;
  keyId: string | null;
};

const PaymentConfigContext = createContext<PaymentConfig | null>(null);

export function PaymentConfigProvider({ config, children }: { config: Promise<PaymentConfig>; children: ReactNode }) {
  const value = use(config);
  return <PaymentConfigContext.Provider value={value}>{children}</PaymentConfigContext.Provider>;
}

export function usePaymentConfig(): PaymentConfig {
  const config = useContext(PaymentConfigContext);
  if (!config) throw new Error('usePaymentConfig must be used inside PaymentConfigProvider');
  return config;
}
