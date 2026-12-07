'use server';

import * as orders from '@tuw/heart/modules/orders';
import { orderSchemas as s } from '@tuw/heart/modules/orders';
import { guards } from './session';





export const listOrdersAction = guards.action({ permission: 'order.view', input: s.adminList }, async ({ input }) => orders.adminListOrders({ tab: input.tab, page: input.page, perPage: input.perPage, ...(input.q !== undefined ? { q: input.q } : {}) }));

export const getOrderAction = guards.action({ permission: 'order.view', input: s.orderRef }, async ({ input }) => orders.adminGetOrder(input.orderNumber));

export const setOrderStatusAction = guards.action({ permission: 'order.update_status', input: s.adminStatus }, async ({ input, ctx }) =>
  orders.adminSetOrderStatus({ orderNumber: input.orderNumber, to: input.to, ...(input.note !== undefined ? { note: input.note } : {}), ...(input.carrier !== undefined ? { carrier: input.carrier } : {}), ...(input.trackingNumber !== undefined ? { trackingNumber: input.trackingNumber } : {}) }, ctx.user!.id, { canRefund: ctx.user!.permissions.includes('order.refund') }));

export const setOrdersStatusAction = guards.action({ permission: 'order.update_status', input: s.adminBulkStatus }, async ({ input, ctx }) =>
  orders.adminSetOrdersStatus(input.orderNumbers, input.to, ctx.user!.id, { canRefund: ctx.user!.permissions.includes('order.refund') }));
