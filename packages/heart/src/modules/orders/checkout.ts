import 'server-only';
import { deliveryWindow } from './delivery-estimate.ts';
import { notifyNewOrder } from './notify.ts';
import './events.ts';
import { sql } from 'drizzle-orm';
import { withTransaction, type Transaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { emit } from '../../platform/events/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import { toRupees, toPaise } from '../../platform/money/index.ts';
import { containsQaDemoSku, onlyQaDemoSku, qaDemoShippingRates, qaDemoTotals } from '../../platform/qa-demo-product/index.ts';
import { getPaymentGateway } from '../../integrations/payments/index.ts';
import { signReceipt } from '../auth/tokens.ts';
import { markAbandonedConverted } from '../analytics/index.ts';
import { checkoutBlockers, lockForCheckout, markConverted, type CartOwner } from '../cart/index.ts';
import { orderLineFacts } from '../catalog/index.ts';
import { getMyHousehold, profileIdForUser } from '../customers/index.ts';
import { release, reserve } from '../inventory/index.ts';
import { refundCancelledOrder, takePayment } from '../payments/index.ts';
import { getSettings } from '../settings/index.ts';
import { findDiscount, redeemDiscount } from './discounts.ts';
import * as giftCards from '../gift-cards/index.ts';
import { priceOrder, type Totals } from './pricing.ts';
import type { PlaceOrderInput } from './schemas.ts';

// Checkout (DOC/backend/06 "Transaction scopes"): one transaction writes the
// order, its lines, the stock, the discount use, the payment and the
// converted bag, or writes nothing. The same checkout key always resolves to
// the same order, even a week later.

export type Buyer = { userId: string; email: string } | { sessionId: string };

export interface PlacedOrder {
  orderId: string;
  orderNumber: string;
  /** Lets a guest open their own receipt (and is harmless for an account). */
  receipt: string;
  totals: Totals;
  cancellableUntil: string;
  replayed: boolean;
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * TUW-261112-K7Q4M: the store's date plus five unambiguous characters.
 * Exported because a returns approval creates its own follow-up order.
 */
export async function nextOrderNumber(tx: Transaction): Promise<string> {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(2).replace(/-/g, '');
  for (let attempt = 0; attempt < 8; attempt++) {
    const tail = Array.from({ length: 5 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
    const candidate = `TUW-${day}-${tail}`;
    const { rows } = await tx.execute(sql`SELECT 1 FROM orders WHERE order_number = ${candidate}`);
    if (!rows.length) return candidate;
  }
  throw new AppError('INTERNAL_ERROR', 'Could not number the order. Please try again.');
}

const buyerRef = (buyer: Buyer, guestEmail: string | undefined) => ('userId' in buyer ? buyer.userId : `guest:${guestEmail}`);

async function findByKey(db: Pick<Transaction, 'execute'>, ref: string, key: string) {
  const { rows } = await db.execute<{ id: string; order_number: string; subtotal: string; discount: string; shipping_fee: string; tax: string; gift_card_amount: string; grand_total: string; cancellable_until: string }>(sql`
    SELECT id, order_number, subtotal, discount, shipping_fee, tax, gift_card_amount, grand_total, cancellable_until FROM orders
    WHERE COALESCE(placed_by_user_id::text, 'guest:' || lower(guest_email)) = ${ref} AND idempotency_key = ${key}`);
  return rows[0] ?? null;
}

const paise = (v: string) => Math.round(Number(v) * 100);
const placedFrom = (r: NonNullable<Awaited<ReturnType<typeof findByKey>>>, replayed: boolean): PlacedOrder => ({
  orderId: r.id, orderNumber: r.order_number, receipt: signReceipt(r.id), replayed,
  cancellableUntil: new Date(r.cancellable_until).toISOString(),
  totals: { subtotalPaise: paise(r.subtotal), discountPaise: paise(r.discount), shippingPaise: paise(r.shipping_fee), taxPaise: paise(r.tax), giftCardPaise: paise(r.gift_card_amount), grandTotalPaise: paise(r.grand_total) },
});

const isKeyClash = (error: unknown) => (error as { cause?: { code?: string; constraint?: string } }).cause?.code === '23505'
  && (error as { cause?: { constraint?: string } }).cause?.constraint === 'one_order_per_idempotency_key';

export async function placeOrder(buyer: Buyer, input: PlaceOrderInput): Promise<PlacedOrder> {
  const isGuest = 'sessionId' in buyer;
  const userId = 'userId' in buyer ? buyer.userId : null;
  if (isGuest && !input.email) throw new AppError('VALIDATION_FAILED', 'Enter your email so we can send the receipt.', [{ field: 'email', message: 'Email required.' }]);
  const guestEmail = isGuest ? input.email!.toLowerCase() : undefined;
  const ref = buyerRef(buyer, guestEmail);
  const owner: CartOwner = isGuest ? { sessionId: buyer.sessionId } : { userId: buyer.userId };
  const gateway = await getPaymentGateway();

  try {
    const placed = await withTransaction(async (tx) => {
      // The bag lock serialises a double submit; the loser then finds the order.
      const bag = await lockForCheckout(tx, owner);
      const earlier = await findByKey(tx, ref, input.checkoutKey);
      if (earlier) return placedFrom(earlier, true);
      if (!bag.id || !bag.lines.length) throw new AppError('RULE_VIOLATION', 'Your bag is empty.');
      const blockers = checkoutBlockers(bag);
      if (blockers.length) throw new AppError('STOCK_INSUFFICIENT', blockers[0]!.reason, blockers.map((b) => ({ field: b.lineId, message: b.reason })));

      const facts = await orderLineFacts(tx, bag.lines.map((l) => l.variantId!));
      const { rows: kinds } = await tx.execute<{ product_kind: string }>(sql`
        SELECT product_kind FROM products WHERE id IN (${sql.join([...new Set(bag.lines.map((l) => l.productUuid))].map((id) => sql`${id}::uuid`), sql`, `)})`);
      if (input.method === 'cod' && kinds.some((k) => k.product_kind === 'gift_card')) {
        throw new AppError('VALIDATION_FAILED', 'Gift cards must be paid for online — cash on delivery is not available for digital gift cards.', [{ field: 'method', message: 'Choose card or UPI for gift cards.' }]);
      }
      const subtotal = bag.lines.reduce((n, l) => n + l.unitPaise * l.qty, 0);
      const discount = input.discountCode ? await findDiscount(tx, input.discountCode, subtotal) : null;
      const settings = await getSettings(tx);
      const windowMinutes = settings['orders.cancel_window_minutes'];
      const totals = priceOrder({
        lines: bag.lines.map((l) => ({ unitPaise: l.unitPaise, qty: l.qty, taxRate: facts.get(l.variantId!)?.taxRate ?? null })),
        discount: discount?.rule ?? null,
        rates: { freeThresholdPaise: settings['shipping.free_threshold'], standardFeePaise: settings['shipping.standard_fee'], expressFeePaise: settings['shipping.express_fee'], codFeePaise: settings['shipping.cod_fee'] },
        speed: input.speed, cashOnDelivery: input.method === 'cod', taxIncluded: settings['tax.included'],
      });

      const orderId = uuidv7();
      const orderNumber = await nextOrderNumber(tx);
      const address = JSON.stringify(input.shippingAddress);
      let account: { profileId: string; householdId: string } | null = null;
      if (userId) {
        const profileId = await profileIdForUser(userId, tx);
        account = { profileId, householdId: (await getMyHousehold(profileId, tx)).householdId };
      }
      const eta = deliveryWindow(input.speed);
      const cancellableUntil = new Date(Date.now() + windowMinutes * 60_000).toISOString();
      await tx.execute(sql`INSERT INTO orders (id, placed_by_user_id, for_profile_id, for_household_id, guest_email, guest_name, guest_phone, order_number, status,
          subtotal, shipping_fee, tax, discount, gift_card_amount, grand_total, payment_status, shipping_address, billing_address, discount_code_id, idempotency_key, cancellable_until, delivery_speed, delivery_estimate_from, delivery_estimate_to)
        VALUES (${orderId}, ${account ? userId : null}, ${account?.profileId ?? null}, ${account?.householdId ?? null},
          ${guestEmail ?? null}, ${isGuest ? input.shippingAddress.fullName : null}, ${isGuest ? input.shippingAddress.phone : null}, ${orderNumber}, 'pending',
          ${toRupees(totals.subtotalPaise)}, ${toRupees(totals.shippingPaise)}, ${toRupees(totals.taxPaise)}, ${toRupees(totals.discountPaise)}, 0, ${toRupees(totals.grandTotalPaise)},
          'pending', ${address}::jsonb, ${address}::jsonb, ${discount?.id ?? null}, ${input.checkoutKey}, ${cancellableUntil}, ${input.speed}, ${eta.from}, ${eta.to})`);

      const items = bag.lines.map((l) => ({ id: uuidv7(), line: l, facts: facts.get(l.variantId!)! }));
      await tx.execute(sql`INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, sku, unit_price, qty, line_total, options, exchange_policy, personalization, preview_image_url, preview_approved_at)
        SELECT x.id, ${orderId}, x.product_id, x.variant_id, x.name, x.sku, x.unit_price, x.qty, x.line_total, x.options, x.policy, x.personalization, x.preview, CASE WHEN x.personalization IS NULL THEN NULL ELSE now() END
        FROM jsonb_to_recordset(${JSON.stringify(items.map(({ id, line, facts: f }) => ({
          id, product_id: line.productUuid, variant_id: line.variantId, name: line.title, sku: f.sku, unit_price: toRupees(line.unitPaise), qty: line.qty,
          line_total: toRupees(line.unitPaise * line.qty), options: { ...(line.color ? { Color: line.color } : {}), ...(line.size ? { Size: line.size } : {}) },
          policy: f.exchangePolicy, personalization: line.personalization, preview: line.previewImageUrl,
        })))}::jsonb) AS x(id uuid, product_id uuid, variant_id uuid, name text, sku text, unit_price numeric, qty int, line_total numeric, options jsonb, policy text, personalization jsonb, preview text)`);

      await reserve(tx, { orderId, lines: items.map((i) => ({ orderItemId: i.id, variantId: i.line.variantId!, qty: i.line.qty })) });
      if (discount) await redeemDiscount(tx, discount.id);
      let giftCardApplied = 0;
      if (input.giftCardCode) {
        const redeemed = await giftCards.redeem(tx, { code: input.giftCardCode, amountPaise: totals.grandTotalPaise, orderId });
        giftCardApplied = redeemed.appliedPaise;
      }
      const payable = totals.grandTotalPaise - giftCardApplied;
      totals.giftCardPaise = giftCardApplied;
      let payment: { captured: boolean };
      if (input.prepaid) {
        const { rows: intents } = await tx.execute<{ id: string; amount_paise: string; status: string; provider: string }>(sql`
          SELECT id, amount_paise, status, provider FROM payment_intents WHERE checkout_key = ${input.checkoutKey}::uuid FOR UPDATE`);
        const intent = intents[0];
        if (!intent) throw new AppError('RULE_VIOLATION', 'That payment attempt was not found.');
        if (intent.status !== 'paid') throw new AppError('RULE_VIOLATION', 'That payment has not been verified yet.');
        if (Number(intent.amount_paise) !== payable) {
          throw new AppError('RULE_VIOLATION', 'The paid amount does not match this order. Contact support; do not pay again.');
        }
        await tx.execute(sql`INSERT INTO payments (id, order_id, provider, method, amount, status, transaction_id, paid_at)
          VALUES (${uuidv7()}, ${orderId}::uuid, ${intent.provider}, ${input.method}, ${toRupees(payable)}, 'captured', ${input.prepaid.providerPaymentId}, now())`);
        await tx.execute(sql`UPDATE payment_intents SET order_id=${orderId}::uuid, updated_at=now() WHERE id=${intent.id}::uuid`);
        payment = { captured: true };
      } else {
        payment = await takePayment(tx, gateway, { orderId, method: input.method, amountPaise: payable, reference: orderId, simulate: input.simulate });
      }
      await tx.execute(sql`UPDATE orders SET payment_status = ${payment.captured ? 'paid' : 'pending'}, gift_card_amount = ${toRupees(giftCardApplied)} WHERE id = ${orderId}`);
      await notifyNewOrder(tx, orderId);

      if (payment.captured) {
        const { rows: giftLines } = await tx.execute<{ id: string; qty: number; unit_price: string; personalization: { recipientName?: string; recipientEmail?: string; message?: string } | null }>(sql`
          SELECT oi.id, oi.qty, oi.unit_price, oi.personalization FROM order_items oi JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = ${orderId}::uuid AND p.product_kind = 'gift_card'`);
        let buyerEmail = guestEmail ?? null;
        if (!buyerEmail && userId) {
          const { rows: u } = await tx.execute<{ email: string }>(sql`SELECT email FROM users WHERE id = ${userId}::uuid`);
          buyerEmail = u[0]?.email ?? null;
        }
        for (const line of giftLines) {
          for (let unit = 1; unit <= line.qty; unit++) {
            const recipientName = line.personalization?.recipientName ?? null;
            const recipientEmail = line.personalization?.recipientEmail ?? buyerEmail;
            const issued = await giftCards.issue(tx, {
              amountPaise: toPaise(line.unit_price),
              purchasedOrderItemId: line.id,
              purchasedUnitNo: unit,
              issuedBy: userId ?? null,
              recipientName,
              recipientEmail,
              message: line.personalization?.message ?? null,
            });
            if (recipientEmail) {
              const sender = await import('../../integrations/email/index.ts').then((m) => m.getEmailSender());
              const expiry = new Date(issued.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
              await sender.send({
                to: recipientEmail,
                subject: 'Your The Unplugged Wear gift card',
                template: 'gift_card.issued',
                link: `code:${issued.code};expires:${expiry}`,
                dedupeKey: `gift_card.issued:${issued.id}`,
              });
            }
          }
        }
      }
      await tx.execute(sql`INSERT INTO order_status_history (id, order_id, from_status, to_status, note, actor)
        VALUES (${uuidv7()}, ${orderId}, NULL, 'pending', ${payment.captured ? 'Paid; free to cancel until the window ends' : 'Cash on delivery; free to cancel until the window ends'}, ${userId ?? 'guest'})`);
      await markConverted(tx, bag.id);
      await markAbandonedConverted(tx, bag.id);
      return { orderId, orderNumber, receipt: signReceipt(orderId), totals, cancellableUntil, replayed: false };
    });
    if (!placed.replayed) void emit('order.placed', { orderId: placed.orderId, orderNumber: placed.orderNumber, paid: input.method !== 'cod' });
    return placed;
  } catch (error) {
    // Two submits raced past the lock (different bags): the key still names one order.
    if (isKeyClash(error)) {
      const earlier = await findByKey((await import('../../platform/db/index.ts')).getDb(), ref, input.checkoutKey);
      if (earlier) return placedFrom(earlier, true);
    }
    throw error;
  }
}

export interface PendingOrder {
  orderId: string;
  orderNumber: string;
  receipt: string;
  amountPaise: number;
  totals: Totals;
  cancellableUntil: string;
  intentId: string;
  replayed: boolean;
}

function checkoutRates(settings: Awaited<ReturnType<typeof getSettings>>, facts: Awaited<ReturnType<typeof orderLineFacts>>) {
  if (containsQaDemoSku([...facts.values()].map((f) => f.sku))) return qaDemoShippingRates();
  return {
    freeThresholdPaise: settings['shipping.free_threshold'],
    standardFeePaise: settings['shipping.standard_fee'],
    expressFeePaise: settings['shipping.express_fee'],
    codFeePaise: settings['shipping.cod_fee'],
  };
}

/** Create the order before any provider call. Payment stays pending until confirmed. */
export async function createPendingOrder(buyer: Buyer, input: PlaceOrderInput): Promise<PendingOrder> {
  const isGuest = 'sessionId' in buyer;
  const userId = 'userId' in buyer ? buyer.userId : null;
  if (isGuest && !input.email) throw new AppError('VALIDATION_FAILED', 'Enter your email so we can send the receipt.', [{ field: 'email', message: 'Email required.' }]);
  const guestEmail = isGuest ? input.email!.toLowerCase() : undefined;
  const ref = buyerRef(buyer, guestEmail);
  const owner: CartOwner = isGuest ? { sessionId: buyer.sessionId } : { userId: buyer.userId };

  let placed: { order: Omit<PendingOrder, 'intentId' | 'replayed'>; intentId: string; replayed: boolean };
  try {
  placed = await withTransaction(async (tx) => {
    const bag = await lockForCheckout(tx, owner);
    const earlier = await findByKey(tx, ref, input.checkoutKey);
    if (earlier) {
      const { rows: ints } = await tx.execute<{ id: string }>(sql`SELECT id FROM payment_intents WHERE checkout_key=${input.checkoutKey}::uuid`);
      return {
        order: { ...placedFrom(earlier, true), amountPaise: paise(earlier.grand_total) - paise(earlier.gift_card_amount) },
        intentId: ints[0]?.id ?? '', replayed: true,
      };
    }
    if (!bag.id || !bag.lines.length) throw new AppError('RULE_VIOLATION', 'Your bag is empty.');
    const blockers = checkoutBlockers(bag);
    if (blockers.length) throw new AppError('STOCK_INSUFFICIENT', blockers[0]!.reason, blockers.map((b) => ({ field: b.lineId, message: b.reason })));

    const facts = await orderLineFacts(tx, bag.lines.map((l) => l.variantId!));
    const skus = [...facts.values()].map((f) => f.sku);
    const isQa = containsQaDemoSku(skus);
    if (isQa && !onlyQaDemoSku(skus)) throw new AppError('RULE_VIOLATION', 'The demo product must be ordered by itself.');
    if (isQa && bag.lines.some((l) => l.qty !== 1)) throw new AppError('RULE_VIOLATION', 'The demo product can only be ordered one at a time.');

    const subtotal = bag.lines.reduce((n, l) => n + l.unitPaise * l.qty, 0);
    const discount = !isQa && input.discountCode ? await findDiscount(tx, input.discountCode, subtotal) : null;
    const settings = await getSettings(tx);
    const totals = isQa ? qaDemoTotals() : priceOrder({
      lines: bag.lines.map((l) => ({ unitPaise: l.unitPaise, qty: l.qty, taxRate: facts.get(l.variantId!)?.taxRate ?? null })),
      discount: discount?.rule ?? null,
      rates: checkoutRates(settings, facts),
      speed: input.speed, cashOnDelivery: input.method === 'cod', taxIncluded: settings['tax.included'],
    });
    // QA demo orders use the existing mock provider row so the DB foreign key
    // stays valid; the invoice document itself is qa_demo_invoice.
    const paymentProviderSlug = isQa ? 'mock' : (await getPaymentGateway()).slug;

    const orderId = uuidv7();
    const orderNumber = await nextOrderNumber(tx);
    const address = JSON.stringify(input.shippingAddress);
    let account: { profileId: string; householdId: string } | null = null;
    if (userId) {
      const profileId = await profileIdForUser(userId, tx);
      account = { profileId, householdId: (await getMyHousehold(profileId, tx)).householdId };
    }
    const eta = deliveryWindow(input.speed);
      const cancellableUntil = new Date(Date.now() + settings['orders.cancel_window_minutes'] * 60_000).toISOString();
    await tx.execute(sql`INSERT INTO orders (id, placed_by_user_id, for_profile_id, for_household_id, guest_email, guest_name, guest_phone, order_number, status,
        subtotal, shipping_fee, tax, discount, gift_card_amount, grand_total, payment_status, shipping_address, billing_address, discount_code_id, idempotency_key, cancellable_until, delivery_speed, delivery_estimate_from, delivery_estimate_to)
      VALUES (${orderId}, ${account ? userId : null}, ${account?.profileId ?? null}, ${account?.householdId ?? null},
        ${guestEmail ?? null}, ${isGuest ? input.shippingAddress.fullName : null}, ${isGuest ? input.shippingAddress.phone : null}, ${orderNumber}, 'pending',
        ${toRupees(totals.subtotalPaise)}, ${toRupees(totals.shippingPaise)}, ${toRupees(totals.taxPaise)}, ${toRupees(totals.discountPaise)}, 0,
        ${toRupees(totals.grandTotalPaise)}, 'pending', ${address}::jsonb, ${address}::jsonb, ${discount?.id ?? null}, ${input.checkoutKey}, ${cancellableUntil}, ${input.speed}, ${eta.from}, ${eta.to})`);

    const items = bag.lines.map((l) => ({
      id: uuidv7(),
      line: isQa ? { ...l, qty: 1, unitPaise: 100 } : l,
      facts: facts.get(l.variantId!)!,
    }));
    await tx.execute(sql`INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, sku, unit_price, qty, line_total, options, exchange_policy, personalization, preview_image_url, preview_approved_at)
      SELECT x.id, ${orderId}, x.product_id, x.variant_id, x.name, x.sku, x.unit_price, x.qty, x.line_total, x.options, x.policy, x.personalization, x.preview, CASE WHEN x.personalization IS NULL THEN NULL ELSE now() END
      FROM jsonb_to_recordset(${JSON.stringify(items.map(({ id, line, facts: f }) => ({
        id, product_id: line.productUuid, variant_id: line.variantId, name: line.title, sku: f.sku, unit_price: toRupees(line.unitPaise), qty: line.qty,
        line_total: toRupees(line.unitPaise * line.qty), options: { ...(line.color ? { Color: line.color } : {}), ...(line.size ? { Size: line.size } : {}) },
        policy: f.exchangePolicy, personalization: line.personalization, preview: line.previewImageUrl,
      })))}::jsonb) AS x(id uuid, product_id uuid, variant_id uuid, name text, sku text, unit_price numeric, qty int, line_total numeric, options jsonb, policy text, personalization jsonb, preview text)`);

    await reserve(tx, { orderId, lines: items.map((i) => ({ orderItemId: i.id, variantId: i.line.variantId!, qty: i.line.qty })) });
    if (discount) await redeemDiscount(tx, discount.id);
    let giftCardPaise = 0;
    if (!isQa && input.giftCardCode) {
      const redeemed = await giftCards.redeem(tx, { code: input.giftCardCode, amountPaise: totals.grandTotalPaise, orderId });
      giftCardPaise = redeemed.appliedPaise;
    }
    const payablePaise = isQa ? qaDemoTotals().grandTotalPaise : totals.grandTotalPaise - giftCardPaise;
    await tx.execute(sql`INSERT INTO payments (id, order_id, provider, method, amount, status, transaction_id)
      VALUES (${uuidv7()}, ${orderId}::uuid, ${paymentProviderSlug}, ${input.method}, ${toRupees(payablePaise)}, 'pending', NULL)`);
    const { rows: intents } = await tx.execute<{ id: string }>(sql`
      INSERT INTO payment_intents (id, checkout_key, provider, order_id, amount_paise, currency, status, payload, created_at, updated_at)
      VALUES (${uuidv7()}, ${input.checkoutKey}::uuid, ${paymentProviderSlug}, ${orderId}::uuid, ${payablePaise}, 'INR', 'created',
        ${JSON.stringify({ buyer, input, cartId: bag.id })}::jsonb, now(), now())
      ON CONFLICT (checkout_key) DO UPDATE SET updated_at=now()
      RETURNING id`);
    await tx.execute(sql`INSERT INTO order_status_history (id, order_id, from_status, to_status, note, actor)
      VALUES (${uuidv7()}, ${orderId}::uuid, NULL, 'pending', 'Order placed; awaiting payment', ${userId ?? 'guest'})`);
    await markConverted(tx, bag.id);
    await markAbandonedConverted(tx, bag.id);
    return {
      order: { orderId, orderNumber, receipt: signReceipt(orderId), amountPaise: payablePaise, totals: { ...totals, giftCardPaise }, cancellableUntil, replayed: false },
      intentId: intents[0]!.id,
      replayed: false,
    };
  });
  } catch (error) {
    // Two submits raced past the bag lock: the checkout key still names one order.
    if (isKeyClash(error)) {
      const earlier = await findByKey((await import('../../platform/db/index.ts')).getDb(), ref, input.checkoutKey);
      if (earlier) {
        const { rows: ints } = await (await import('../../platform/db/index.ts')).getDb().execute<{ id: string }>(sql`
          SELECT id FROM payment_intents WHERE checkout_key=${input.checkoutKey}::uuid`);
        return {
          ...placedFrom(earlier, true),
          amountPaise: paise(earlier.grand_total) - paise(earlier.gift_card_amount),
          intentId: ints[0]?.id ?? '', replayed: true,
        };
      }
    }
    throw error;
  }
  return { ...placed.order, intentId: placed.intentId, replayed: placed.replayed };
}

/** What every cancel does once the status has flipped: stock back, payment refunded, history written. */
export async function afterCancel(tx: Transaction, gateway: Awaited<ReturnType<typeof getPaymentGateway>>, input: { orderId: string; actorId: string; from: string; note: string }): Promise<{ refunded: boolean }> {
  await release(tx, { orderId: input.orderId });
  await giftCards.reverseForOrder(tx, input.orderId, input.actorId);
  const { refunded } = await refundCancelledOrder(tx, gateway, { orderId: input.orderId, actorId: input.actorId, reason: input.note });
  if (refunded) await tx.execute(sql`UPDATE orders SET payment_status = 'refunded' WHERE id = ${input.orderId}`);
  await tx.execute(sql`INSERT INTO order_status_history (id, order_id, from_status, to_status, note, actor)
    VALUES (${uuidv7()}, ${input.orderId}, ${input.from}, 'cancelled', ${refunded ? `${input.note}; payment refunded to source` : input.note}, ${input.actorId})`);
  return { refunded };
}

/**
 * Free cancel inside the window, for the account that placed the order. One
 * conditional update decides it, so a double click or a race with the submit
 * worker cancels once or not at all; stock comes back and a payment is refunded.
 */
export async function cancelOrder(userId: string, orderNumber: string): Promise<{ refunded: boolean }> {
  const gateway = await getPaymentGateway();
  const result = await withTransaction(async (tx) => {
    const { rows } = await tx.execute<{ id: string }>(sql`
      UPDATE orders SET status = 'cancelled', updated_at = now()
      WHERE order_number = ${orderNumber} AND placed_by_user_id = ${userId} AND status = 'pending' AND cancellable_until > now()
      RETURNING id`);
    const order = rows[0];
    if (!order) {
      const { rows: [seen] } = await tx.execute<{ status: string }>(sql`SELECT status FROM orders WHERE order_number = ${orderNumber} AND placed_by_user_id = ${userId}`);
      if (!seen) throw new AppError('NOT_FOUND', 'We could not find that order.');
      throw new AppError('RULE_VIOLATION', seen.status === 'cancelled' ? 'This order is already cancelled.' : 'The free-cancel window has closed, so this order is already with our print partner. Contact us and we will help.');
    }
    const { refunded } = await afterCancel(tx, gateway, { orderId: order.id, actorId: userId, from: 'pending', note: 'Cancelled by the customer' });
    return { orderId: order.id, refunded };
  });
  void emit('order.cancelled', { orderId: result.orderId, orderNumber, refunded: result.refunded });
  return { refunded: result.refunded };
}
