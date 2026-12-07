'use server';

import * as fulfillment from '@tuw/heart/modules/fulfillment';
import { fulfillmentSchemas as s } from '@tuw/heart/modules/fulfillment';
import { guards } from './session';







export const listFulfillmentAction = guards.action({ permission: 'shipment.manage', input: s.adminList }, ({ input }) =>
  fulfillment.adminListFulfillment({ tab: input.tab, page: input.page, perPage: input.perPage, ...(input.q !== undefined ? { q: input.q } : {}) }));

export const getFulfillmentAction = guards.action({ permission: 'shipment.manage', input: s.fulfillmentRef }, ({ input }) =>
  fulfillment.adminGetFulfillment(input.fulfillmentId));

export const submitWaitingAction = guards.action({ permission: 'shipment.manage', input: s.submitNow }, ({ input }) =>
  fulfillment.adminSubmitFulfillment({ orderNumber: input.orderNumber }));

export const retryFulfillmentAction = guards.action({ permission: 'shipment.manage', input: s.fulfillmentRef }, ({ input }) =>
  fulfillment.adminSubmitFulfillment({ fulfillmentId: input.fulfillmentId }));

export const syncFulfillmentAction = guards.action({ permission: 'shipment.manage', input: s.fulfillmentRef }, ({ input }) =>
  fulfillment.adminSyncFulfillment(input.fulfillmentId));

export const cancelFulfillmentAction = guards.action({ permission: 'shipment.manage', input: s.adminCancel }, ({ input, ctx }) =>
  fulfillment.adminCancelFulfillment({ fulfillmentId: input.fulfillmentId, ...(input.note !== undefined ? { note: input.note } : {}) }, ctx.user!.id));

export const setProviderStateAction = guards.action({ permission: 'shipment.manage', input: s.setProviderState }, async ({ input }) => {
  await fulfillment.adminSetFulfillmentState({ fulfillmentId: input.fulfillmentId, status: input.status, ...(input.note !== undefined ? { note: input.note } : {}) });
  return { ok: true };
});

export const reshipAction = guards.action({ permission: 'shipment.manage', input: s.reship }, ({ input, ctx }) =>
  fulfillment.reshipFulfillment(input, ctx.user!.id));

export const listShipmentsAction = guards.action({ permission: 'shipment.manage', input: s.adminShipmentList }, ({ input }) =>
  fulfillment.adminListShipments({ status: input.status, page: input.page, perPage: input.perPage, ...(input.q !== undefined ? { q: input.q } : {}) }));

export const getShipmentAction = guards.action({ permission: 'shipment.manage', input: s.shipmentRef }, ({ input }) =>
  fulfillment.adminGetShipment(input.shipmentId));

export const addTrackingAction = guards.action({ permission: 'shipment.manage', input: s.addTracking }, ({ input }) =>
  fulfillment.adminAddTracking({ orderNumber: input.orderNumber, carrier: input.carrier, trackingNumber: input.trackingNumber, ...(input.shippedAt !== undefined ? { shippedAt: input.shippedAt } : {}), ...(input.estimatedDeliveryAt !== undefined ? { estimatedDeliveryAt: input.estimatedDeliveryAt } : {}), ...(input.note !== undefined ? { note: input.note } : {}) }));

export const setShipmentStatusAction = guards.action({ permission: 'shipment.manage', input: s.setShipmentStatus }, async ({ input }) => {
  await fulfillment.adminSetShipmentStatus({ shipmentId: input.shipmentId, status: input.status, ...(input.location !== undefined ? { location: input.location } : {}), ...(input.note !== undefined ? { note: input.note } : {}) });
  return { ok: true };
});

export const getWalletAction = guards.action({ permission: 'shipment.manage', input: s.walletScope }, async ({ input }) => ({
  summaries: await fulfillment.walletSummaries(),
  ledger: await fulfillment.listWalletLedger({ ...(input.providerId !== undefined ? { providerId: input.providerId } : {}), limit: 40 }),
}));

export const recordWalletEntryAction = guards.action({ permission: 'shipment.manage', input: s.walletEntry }, ({ input, ctx }) =>
  fulfillment.recordWalletEntry({ kind: input.kind, amountPaise: input.amountPaise, note: input.note, ...(input.externalRef !== undefined ? { externalRef: input.externalRef } : {}), ...(input.direction !== undefined ? { direction: input.direction } : {}) }, ctx.user!.id));

export const getCodAction = guards.action({ permission: 'shipment.manage', input: s.empty }, async () => ({
  remittances: await fulfillment.listCodRemittances(),
  pending: await fulfillment.pendingCodParcels(),
}));

export const recordRemittanceAction = guards.action({ permission: 'shipment.manage', input: s.codRemittance }, ({ input, ctx }) =>
  fulfillment.recordCodRemittance(input, ctx.user!.id));

export const createClaimAction = guards.action({ permission: 'shipment.manage', input: s.claimCreate }, ({ input, ctx }) =>
  fulfillment.createClaim({ fulfillmentId: input.fulfillmentId, type: input.type, evidenceMediaIds: input.evidenceMediaIds, hasUnboxingVideo: input.hasUnboxingVideo, ...(input.customerNote !== undefined ? { customerNote: input.customerNote } : {}), ...(input.returnId !== undefined ? { returnId: input.returnId } : {}) }, ctx.user!.id));

export const updateClaimAction = guards.action({ permission: 'shipment.manage', input: s.claimUpdate }, ({ input, ctx }) =>
  fulfillment.updateClaim({ claimId: input.claimId, status: input.status, ...(input.resolution !== undefined ? { resolution: input.resolution } : {}), ...(input.staffNote !== undefined ? { staffNote: input.staffNote } : {}), ...(input.providerTicketRef !== undefined ? { providerTicketRef: input.providerTicketRef } : {}), ...(input.amountPaise !== undefined ? { amountPaise: input.amountPaise } : {}) }, ctx.user!.id));
