export type PaymentStatus = 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded';

export interface PaymentIntentInput {
  reference: string;
  amountPaise: number;
  currency: 'INR';
  simulate?: 'decline';
}

export interface PaymentResult {
  providerRef: string;
  status: PaymentStatus;
  providerStatus: string;
}

export interface PaymentGateway {
  slug: string;
  liveReady(): boolean;
  createPayment(input: PaymentIntentInput): Promise<PaymentResult>;
  refund(input: { providerRef: string; amountPaise: number; reference: string }): Promise<PaymentResult>;
  getPayment?(providerPaymentId: string): Promise<{ status: string; amountPaise?: number | undefined; currency?: string | undefined } | null>;
  getOrderPayments?(providerOrderId: string): Promise<{ id: string; status: string; amountPaise?: number | undefined; currency?: string | undefined }[]>;
  clientConfig?(): { keyId: string } | null;
}

export const mockGateway: PaymentGateway = {
  slug: 'mock',
  liveReady: () => false,
  async createPayment(input) {
    if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) throw new RangeError('amountPaise must be a positive integer');
    const declined = input.simulate === 'decline';
    return { providerRef: `mock_pay_${input.reference}`, status: declined ? 'failed' : 'captured', providerStatus: declined ? 'declined' : 'captured' };
  },
  async refund(input) {
    if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) throw new RangeError('amountPaise must be a positive integer');
    return { providerRef: `mock_refund_${input.reference}`, status: 'refunded', providerStatus: 'processed' };
  },
};

import { razorpayGateway } from './razorpay.ts';

export const paymentAdapters: readonly PaymentGateway[] = [mockGateway, razorpayGateway];
