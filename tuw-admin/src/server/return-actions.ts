'use server';

import * as returns from '@tuw/heart/modules/returns';
import { returnSchemas as s } from '@tuw/heart/modules/returns';
import { guards } from './session';





export const listReturnsAction = guards.action({ permission: 'return.view', input: s.adminList }, async ({ input }) => returns.adminListReturns({ status: input.status, type: input.type, page: input.page, perPage: input.perPage, ...(input.q !== undefined ? { q: input.q } : {}) }));

export const getReturnAction = guards.action({ permission: 'return.view', input: s.returnRef }, async ({ input }) => returns.adminGetReturn(input.returnId));

export const setReturnStatusAction = guards.action({ permission: 'return.manage', input: s.adminStatus }, async ({ input, ctx }) =>
  returns.adminSetReturnStatus({ returnId: input.returnId, to: input.to, ...(input.note !== undefined ? { note: input.note } : {}), ...(input.rejectionReason !== undefined ? { rejectionReason: input.rejectionReason } : {}) }, ctx.user!.id));

export const setReturnItemAction = guards.action({ permission: 'return.manage', input: s.adminItem }, async ({ input, ctx }) =>
  returns.adminSetReturnItem({ returnId: input.returnId, itemId: input.itemId, disposition: input.disposition, ...(input.exchangeVariantId !== undefined ? { exchangeVariantId: input.exchangeVariantId } : {}) }, ctx.user!.id));

export const refundReturnAction = guards.action({ permission: 'return.manage', input: s.adminRefund }, async ({ input, ctx }) =>
  returns.adminRefundReturn({ returnId: input.returnId, method: input.method, refundKey: input.refundKey, ...(input.destination !== undefined ? { destination: input.destination } : {}) }, ctx.user!.id));
