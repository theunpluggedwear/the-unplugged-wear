'use server';

import * as giftCards from '@tuw/heart/modules/gift-cards';
import { giftCardSchemas as s } from '@tuw/heart/modules/gift-cards';
import { guards } from './session';

export const listGiftCardsAction = guards.action({ permission: 'giftcard.manage', input: s.adminList }, ({ input, ctx }) =>
  giftCards.adminListGiftCards({ status: input.status, page: input.page, perPage: input.perPage, ...(input.q !== undefined ? { q: input.q } : {}) }, ctx.user!.id));

export const getGiftCardAction = guards.action({ permission: 'giftcard.manage', input: s.cardRef }, ({ input, ctx }) =>
  giftCards.adminGetGiftCard(input.cardId, ctx.user!.id));

export const issueGiftCardAction = guards.action({ permission: 'giftcard.manage', input: s.issueCard }, ({ input, ctx }) =>
  giftCards.adminIssueCard({ amountPaise: input.amountPaise, ...(input.recipientName !== undefined ? { recipientName: input.recipientName } : {}), ...(input.recipientEmail !== undefined ? { recipientEmail: input.recipientEmail } : {}), ...(input.message !== undefined ? { message: input.message } : {}), ...(input.issuedBy !== undefined ? { issuedBy: input.issuedBy } : {}) }, ctx.user!.id));

export const adjustGiftCardAction = guards.action({ permission: 'giftcard.manage', input: s.adjustCard }, ({ input, ctx }) =>
  giftCards.adminAdjustCard(input, ctx.user!.id));

export const setGiftCardStatusAction = guards.action({ permission: 'giftcard.manage', input: s.setStatus }, ({ input, ctx }) =>
  giftCards.adminSetStatus(input.cardId, input.status, ctx.user!.id));

export const checkBalanceAction = guards.action({ permission: 'giftcard.manage', input: s.balanceCheck }, ({ input }) =>
  giftCards.balance(input.code));