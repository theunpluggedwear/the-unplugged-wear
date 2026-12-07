import { NextRequest } from 'next/server';
import { handleProviderWebhook } from '@/server/webhook-handler';

export async function POST(req: NextRequest) {
  return handleProviderWebhook('razorpay', req);
}
