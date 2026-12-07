export type FulfillmentStatus =
  | 'pending' | 'submitted' | 'on_hold' | 'in_production' | 'shipped'
  | 'delivery_exception' | 'delivered' | 'rto_initiated' | 'returned'
  | 'cancelled' | 'failed';

const FULFILLMENT_STATUS_VALUES = new Set<string>([
  'pending', 'submitted', 'on_hold', 'in_production', 'shipped',
  'delivery_exception', 'delivered', 'rto_initiated', 'returned',
  'cancelled', 'failed',
]);
const isFulfillmentStatus = (value: string): value is FulfillmentStatus => FULFILLMENT_STATUS_VALUES.has(value);

export interface FulfillmentOrderLine {
  sku: string;
  quantity: number;
  unitPricePaise?: number;
  payload?: Record<string, unknown>;
}

export interface FulfillmentOrderInput {
  reference: string;
  gateway: 'prepaid' | 'cod';
  codAmountPaise?: number | undefined;
  totalPaise?: number;
  lines: FulfillmentOrderLine[];
  shipTo: { name: string; line1: string; line2?: string | null; city: string; state: string; postalCode: string; phone: string; email: string; country?: string };
}

export interface ProviderOrderState {
  providerOrderRef: string;
  providerStatus: string;
  status: FulfillmentStatus;
  courier?: string | null;
  awb?: string | null;
  providerCostPaise?: number | null;
  raw?: Record<string, unknown>;
}

export interface FulfillmentPartner {
  slug: string;
  liveReady(): boolean;
  createOrder(input: FulfillmentOrderInput): Promise<ProviderOrderState>;
  getOrder(providerOrderRef: string): Promise<ProviderOrderState>;
  cancelOrder(providerOrderRef: string): Promise<{ cancelled: boolean; providerStatus: string }>;
  mapStatus(raw: string): FulfillmentStatus;
}

const QIKINK_STATUS: Record<string, FulfillmentStatus> = {
  'on hold': 'on_hold',
  'live oos': 'on_hold',
  live: 'submitted',
  'to be printed': 'in_production',
  'partially picklisted': 'in_production',
  printed: 'in_production',
  manifested: 'in_production',
  'in-transit': 'shipped',
  'in transit': 'shipped',
  exception: 'delivery_exception',
  delivered: 'delivered',
  'rto initiated': 'rto_initiated',
  returned: 'returned',
  cancelled: 'cancelled',
};

export const mapQikinkStatus = (raw: string): FulfillmentStatus => QIKINK_STATUS[raw.trim().toLowerCase()] ?? 'on_hold';

function validate(input: FulfillmentOrderInput) {
  if (!input.reference) throw new RangeError('reference is required');
  if (!input.lines.length || input.lines.some((l) => !l.sku || !Number.isInteger(l.quantity) || l.quantity < 1)) throw new RangeError('every line needs a SKU and a quantity ≥ 1');
  if (input.gateway === 'cod' && !(Number.isSafeInteger(input.codAmountPaise) && (input.codAmountPaise ?? 0) > 0)) throw new RangeError('COD orders need a positive codAmountPaise');
}

export function createQikinkSimulator(): FulfillmentPartner {
  const orders = new Map<string, string>();
  return {
    slug: 'qikink',
    liveReady: () => false,
    mapStatus: mapQikinkStatus,
    async createOrder(input) {
      validate(input);
      const ref = `sim_qk_${input.reference}`;
      if (!orders.has(ref)) orders.set(ref, 'Live');
      const word = orders.get(ref)!;
      return { providerOrderRef: ref, providerStatus: word, status: mapQikinkStatus(word) };
    },
    async getOrder(ref) {
      const word = orders.get(ref);
      if (!word) throw new RangeError(`Unknown simulated order ${ref}`);
      return { providerOrderRef: ref, providerStatus: word, status: mapQikinkStatus(word) };
    },
    async cancelOrder(ref) {
      const word = orders.get(ref);
      if (!word) throw new RangeError(`Unknown simulated order ${ref}`);
      if (word !== 'Live') return { cancelled: false, providerStatus: word };
      orders.set(ref, 'Cancelled');
      return { cancelled: true, providerStatus: 'Cancelled' };
    },
  };
}

export const customAtelier: FulfillmentPartner = {
  slug: 'custom_atelier',
  liveReady: () => true,
  mapStatus: (raw) => {
    const status = raw.trim().toLowerCase();
    return isFulfillmentStatus(status) ? status : 'on_hold';
  },
  async createOrder(input) {
    validate(input);
    return { providerOrderRef: `atelier_${input.reference}`, providerStatus: 'submitted', status: 'submitted' };
  },
  async getOrder(ref) {
    return { providerOrderRef: ref, providerStatus: 'submitted', status: 'submitted' };
  },
  async cancelOrder() {
    return { cancelled: true, providerStatus: 'cancelled' };
  },
};

export const qikinkSimulator = createQikinkSimulator();
