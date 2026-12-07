'use client';

import React from 'react';
import { PaymentSimulationPanel } from '@storefront/components/commerce';
import LivePaymentPanel from '@storefront/components/commerce/LivePaymentPanel';

interface PaymentStepProps {
  available: boolean;
  placeError: string | null;
  retryablePayment: boolean;
  placing: boolean;
  displayPayable: number;
  onPaymentSuccess: (method: 'UPI' | 'Card' | 'COD (Demo)') => void;
  onPaymentFail: (reason: string) => void;
  onCancel: () => void;
  onNewAttempt: () => void;
}

export default function PaymentStep({
  available, placeError, retryablePayment, placing, displayPayable,
  onPaymentSuccess, onPaymentFail, onCancel, onNewAttempt,
}: PaymentStepProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-store-card-border pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
          {available ? 'Secure Payment' : 'Payment Authorization Sandbox'}
        </span>
      </div>

      {placeError && (
        <div role="alert" className="p-4 border border-red-200 bg-red-50 text-sm text-red-800">
          {placeError}
          {retryablePayment && (
            <button
              type="button"
              onClick={onNewAttempt}
              className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-full border border-red-800 text-xs font-semibold uppercase tracking-wider hover:bg-red-100 cursor-pointer"
            >
              Start new payment attempt
            </button>
          )}
        </div>
      )}
      {placing && (
        <p role="status" className="text-sm text-store-text-secondary">Placing your order…</p>
      )}

      {available ? (
        <LivePaymentPanel
          totalAmount={displayPayable}
          placing={placing}
          onPay={onPaymentSuccess}
          onCancel={onCancel}
        />
      ) : (
        <PaymentSimulationPanel
          totalAmount={displayPayable}
          onPaymentSuccess={onPaymentSuccess}
          onPaymentFail={onPaymentFail}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
