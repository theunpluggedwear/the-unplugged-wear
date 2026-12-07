'use server';

import * as content from '@tuw/heart/modules/content';
import { contentSchemas as s, CMS_TAGS, FAQ_TAG } from '@tuw/heart/modules/content';
import { guards } from './session';
import { refreshStorefront } from './storefront-cache';





const refresh = (tag: string) => refreshStorefront([tag]);

export const listPagesAction = guards.action({ permission: 'content.manage', input: s.listPages }, ({ ctx }) =>
  content.adminListPages(ctx.user!.id));

export const savePageAction = guards.action({ permission: 'content.manage', input: s.savePage }, async ({ input, ctx }) => {
  const page = await content.adminSavePage({ slug: input.slug, title: input.title, blocks: input.blocks, isActive: input.isActive, ...(input.seo !== undefined ? { seo: input.seo } : {}) }, ctx.user!.id);
  return { page, storefront: await refresh(CMS_TAGS.pages) };
});

export const getNavigationAction = guards.action({ permission: 'content.manage', input: s.getNavigationInput }, ({ ctx }) =>
  content.adminGetNavigation(ctx.user!.id));

export const saveNavigationAction = guards.action({ permission: 'content.manage', input: s.saveNavigation }, async ({ input, ctx }) => {
  const navbar = await content.adminSaveNavigation(input.navbar, ctx.user!.id);
  return { navbar, storefront: await refresh(CMS_TAGS.nav) };
});

export const getMenuAction = guards.action({ permission: 'content.manage', input: s.getNavigationInput }, ({ ctx }) =>
  content.adminGetMenu(ctx.user!.id));

export const saveMenuAction = guards.action({ permission: 'content.manage', input: s.saveMenu }, async ({ input, ctx }) => {
  const items = await content.adminSaveMenu(input.items, ctx.user!.id);
  return { items, storefront: await refresh(CMS_TAGS.nav) };
});

export const listFaqsAction = guards.action({ permission: 'content.manage', input: s.faqList }, ({ ctx }) =>
  content.adminListFaqs(ctx.user!.id));

export const saveFaqAction = guards.action({ permission: 'content.manage', input: s.saveFaq }, async ({ input, ctx }) => {
  const faq = await content.adminSaveFaq({ scope: input.scope, question: input.question, answer: input.answer, sortOrder: input.sortOrder, isPublished: input.isPublished, ...(input.id !== undefined ? { id: input.id } : {}), ...(input.productId !== undefined ? { productId: input.productId } : {}), ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}), ...(input.groupLabel !== undefined ? { groupLabel: input.groupLabel } : {}) }, ctx.user!.id);
  return { faq, storefront: await refresh(FAQ_TAG) };
});

export const deleteFaqAction = guards.action({ permission: 'content.manage', input: s.faqRef }, async ({ input, ctx }) => {
  await content.adminDeleteFaq(input.id, ctx.user!.id);
  return { storefront: await refresh(FAQ_TAG) };
});

export const listMediaAction = guards.action({ permission: 'content.manage', input: s.listMedia }, ({ input, ctx }) =>
  content.adminListMedia(input.usage, ctx.user!.id));

export const saveMediaAction = guards.action({ permission: 'content.manage', input: s.saveMedia }, ({ input, ctx }) =>
  content.adminSaveMedia({ url: input.url, usage: input.usage, ...(input.id !== undefined ? { id: input.id } : {}), ...(input.filename !== undefined ? { filename: input.filename } : {}), ...(input.sizeBytes !== undefined ? { sizeBytes: input.sizeBytes } : {}), ...(input.alt !== undefined ? { alt: input.alt } : {}), ...(input.width !== undefined ? { width: input.width } : {}), ...(input.height !== undefined ? { height: input.height } : {}), ...(input.mimeType !== undefined ? { mimeType: input.mimeType } : {}) }, ctx.user!.id));

export const deleteMediaAction = guards.action({ permission: 'content.manage', input: s.mediaRef }, ({ input, ctx }) =>
  content.adminDeleteMedia(input.id, ctx.user!.id));

export const getHomeCmsAction = guards.action({ permission: 'content.manage', input: s.getHomeCms }, ({ ctx }) =>
  content.adminGetHomeCms(ctx.user!.id));

export const saveHomeFeaturedAction = guards.action({ permission: 'content.manage', input: s.saveHomeFeatured }, async ({ input, ctx }) => {
  const config = await content.adminSaveHomeFeatured(input, ctx.user!.id);
  return { config, storefront: await refresh(CMS_TAGS.home) };
});

export const saveHomeJournalAction = guards.action({ permission: 'content.manage', input: s.saveHomeJournal }, async ({ input, ctx }) => {
  const config = await content.adminSaveHomeJournal({ ...input, categorySlug: input.categorySlug ?? null }, ctx.user!.id);
  return { config, storefront: await refresh(CMS_TAGS.home) };
});

export const listDesignsAction = guards.action({ permission: 'content.manage', input: s.listDesigns }, ({ input, ctx }) =>
  content.adminListDesigns({ ...(input.category !== undefined ? { category: input.category } : {}), ...(input.status !== undefined ? { status: input.status } : {}) }, ctx.user!.id));

export const saveDesignAction = guards.action({ permission: 'content.manage', input: s.saveDesign }, ({ input, ctx }) =>
  content.adminSaveDesign({ name: input.name, category: input.category, status: input.status, ...(input.id !== undefined ? { id: input.id } : {}), ...(input.designer !== undefined ? { designer: input.designer } : {}), ...(input.placement !== undefined ? { placement: input.placement } : {}), ...(input.dimensions !== undefined ? { dimensions: input.dimensions } : {}), ...(input.fileFormat !== undefined ? { fileFormat: input.fileFormat } : {}), ...(input.fileSizeBytes !== undefined ? { fileSizeBytes: input.fileSizeBytes } : {}), ...(input.mediaId !== undefined ? { mediaId: input.mediaId } : {}), ...(input.notes !== undefined ? { notes: input.notes } : {}) }, ctx.user!.id));

export const deleteDesignAction = guards.action({ permission: 'content.manage', input: s.designRef }, ({ input, ctx }) =>
  content.adminDeleteDesign(input.id, ctx.user!.id));
