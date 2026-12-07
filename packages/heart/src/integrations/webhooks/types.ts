import 'server-only';

export type WebhookKind =
  | 'payment_captured'
  | 'payment_failed'
  | 'invoice_paid'
  | 'invoice_partially_paid'
  | 'invoice_expired'
  | 'refund_created'
  | 'refund_processed'
  | 'refund_failed'
  | 'authorization'
  | 'pending'
  | 'downtime'
  | 'refund_speed_changed'
  | 'dispute'
  | 'unknown';

export interface NormalizedWebhookEvent {
  provider: string;
  providerEventId: string;
  eventType: string;
  kind: WebhookKind;
  raw: unknown;
  providerOrderId?: string | undefined;
  providerPaymentId?: string | undefined;
  providerRefundId?: string | undefined;
  providerDocumentId?: string | undefined;
  documentStatus?: string | undefined;
  amountPaise?: number | undefined;
  currency?: string | undefined;
  status?: string | undefined;
  occurredAt?: string | undefined;
}

export interface WebhookProvider {
  slug: string;
  verify(rawBody: string, headers: Headers): boolean;
  normalize(rawBody: string, headers: Headers): NormalizedWebhookEvent | null;
}
