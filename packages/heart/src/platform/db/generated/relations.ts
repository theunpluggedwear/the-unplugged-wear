import { relations } from "drizzle-orm/relations";
import { products, productSourceRows, productVariants, users, profiles, brands, categories, integrationProviders, sizeCharts, passwordResetTokens, emailVerificationTokens, loginAttempts, refreshTokens, customerNotes, staffInvitations, roles, auditLogs, attributeValues, productImages, orders, stockMovements, orderItems, productDiscounts, reviews, paymentIntents, carts, wishlists, wishlistItems, cartItems, payments, refunds, returns, returnStatusHistory, returnItems, fulfillmentOrders, shipments, shipmentEvents, importJobs, idempotencyKeys, webhookEvents, media, blogAuthors, blogs, blogCategories, blogRevisions, blogSlugHistory, designAssets, newsletterSubscribers, storeSettings, faqs, giftCards, stockAlertSubscriptions, providerProductMappings, providerCodRemittances, fulfillmentOrderItems, providerWalletLedger, attributeDefinitions, fulfillmentClaims, households, householdInvitations, addresses, stylingCategorySlots, stylingSlots, stylingSlotRules, stylingValueAffinity, stylingOverrides, stylingEvents, analyticsSessions, abandonedCarts, supportTickets, supportMessages, notifications, discountCodes, householdMembers, paymentDocuments, orderStatusHistory, giftCardTransactions, permissions, rolePermissions, userRoles, blogPostTags, blogTags, collections, collectionProducts, blogPostMedia, productAttributeLinkValues, productVariantAttributeValues, productAttributeLinks, profileSizePreferences, stylingCoPurchase } from "./schema.ts";

export const productSourceRowsRelations = relations(productSourceRows, ({one, many}) => ({
	product: one(products, {
		fields: [productSourceRows.productId],
		references: [products.id]
	}),
	productVariants: many(productVariants),
}));

export const productsRelations = relations(products, ({one, many}) => ({
	productSourceRows: many(productSourceRows),
	productVariants: many(productVariants),
	brand: one(brands, {
		fields: [products.brandId],
		references: [brands.id]
	}),
	category: one(categories, {
		fields: [products.categoryId],
		references: [categories.id]
	}),
	integrationProvider: one(integrationProviders, {
		fields: [products.partnerProvider],
		references: [integrationProviders.slug]
	}),
	sizeChart: one(sizeCharts, {
		fields: [products.sizeChartId],
		references: [sizeCharts.id]
	}),
	productImages: many(productImages),
	stockMovements: many(stockMovements),
	productDiscounts: many(productDiscounts),
	reviews: many(reviews),
	wishlistItems: many(wishlistItems),
	cartItems: many(cartItems),
	orderItems: many(orderItems),
	faqs: many(faqs),
	stockAlertSubscriptions: many(stockAlertSubscriptions),
	stylingOverrides_sourceProductId: many(stylingOverrides, {
		relationName: "stylingOverrides_sourceProductId_products_id"
	}),
	stylingOverrides_targetProductId: many(stylingOverrides, {
		relationName: "stylingOverrides_targetProductId_products_id"
	}),
	stylingEvents_relatedProductId: many(stylingEvents, {
		relationName: "stylingEvents_relatedProductId_products_id"
	}),
	stylingEvents_sourceProductId: many(stylingEvents, {
		relationName: "stylingEvents_sourceProductId_products_id"
	}),
	collectionProducts: many(collectionProducts),
	productAttributeLinkValues: many(productAttributeLinkValues),
	productAttributeLinks: many(productAttributeLinks),
	stylingCoPurchases_productAId: many(stylingCoPurchase, {
		relationName: "stylingCoPurchase_productAId_products_id"
	}),
	stylingCoPurchases_productBId: many(stylingCoPurchase, {
		relationName: "stylingCoPurchase_productBId_products_id"
	}),
}));

export const productVariantsRelations = relations(productVariants, ({one, many}) => ({
	product: one(products, {
		fields: [productVariants.productId],
		references: [products.id]
	}),
	productSourceRow: one(productSourceRows, {
		fields: [productVariants.sourceRowId],
		references: [productSourceRows.id]
	}),
	productImages: many(productImages),
	stockMovements: many(stockMovements),
	cartItems: many(cartItems),
	orderItems: many(orderItems),
	returnItems: many(returnItems),
	stockAlertSubscriptions: many(stockAlertSubscriptions),
	providerProductMappings: many(providerProductMappings),
	productVariantAttributeValues: many(productVariantAttributeValues),
}));

export const profilesRelations = relations(profiles, ({one, many}) => ({
	user: one(users, {
		fields: [profiles.userId],
		references: [users.id]
	}),
	customerNotes: many(customerNotes),
	carts: many(carts),
	returns: many(returns),
	householdInvitations: many(householdInvitations),
	addresses: many(addresses),
	orders: many(orders),
	householdMembers: many(householdMembers),
	profileSizePreferences: many(profileSizePreferences),
}));

export const usersRelations = relations(users, ({many}) => ({
	profiles: many(profiles),
	passwordResetTokens: many(passwordResetTokens),
	emailVerificationTokens: many(emailVerificationTokens),
	loginAttempts: many(loginAttempts),
	refreshTokens: many(refreshTokens),
	customerNotes: many(customerNotes),
	staffInvitations: many(staffInvitations),
	auditLogs: many(auditLogs),
	reviews: many(reviews),
	carts: many(carts),
	wishlists: many(wishlists),
	refunds: many(refunds),
	returns_decidedBy: many(returns, {
		relationName: "returns_decidedBy_users_id"
	}),
	returns_requestedByUserId: many(returns, {
		relationName: "returns_requestedByUserId_users_id"
	}),
	importJobs: many(importJobs),
	idempotencyKeys: many(idempotencyKeys),
	media: many(media),
	blogAuthors: many(blogAuthors),
	blogs_createdBy: many(blogs, {
		relationName: "blogs_createdBy_users_id"
	}),
	blogs_updatedBy: many(blogs, {
		relationName: "blogs_updatedBy_users_id"
	}),
	blogRevisions: many(blogRevisions),
	designAssets: many(designAssets),
	newsletterSubscribers: many(newsletterSubscribers),
	storeSettings: many(storeSettings),
	faqs: many(faqs),
	giftCards: many(giftCards),
	stockAlertSubscriptions: many(stockAlertSubscriptions),
	fulfillmentClaims: many(fulfillmentClaims),
	householdInvitations: many(householdInvitations),
	stylingOverrides: many(stylingOverrides),
	stylingEvents: many(stylingEvents),
	analyticsSessions: many(analyticsSessions),
	abandonedCarts: many(abandonedCarts),
	supportTickets_assignedTo: many(supportTickets, {
		relationName: "supportTickets_assignedTo_users_id"
	}),
	supportTickets_userId: many(supportTickets, {
		relationName: "supportTickets_userId_users_id"
	}),
	supportMessages: many(supportMessages),
	notifications: many(notifications),
	orders: many(orders),
	userRoles: many(userRoles),
}));

export const brandsRelations = relations(brands, ({many}) => ({
	products: many(products),
}));

export const categoriesRelations = relations(categories, ({one, many}) => ({
	products: many(products),
	category: one(categories, {
		fields: [categories.parentId],
		references: [categories.id],
		relationName: "categories_parentId_categories_id"
	}),
	categories: many(categories, {
		relationName: "categories_parentId_categories_id"
	}),
	faqs: many(faqs),
	stylingCategorySlots: many(stylingCategorySlots),
	profileSizePreferences: many(profileSizePreferences),
}));

export const integrationProvidersRelations = relations(integrationProviders, ({many}) => ({
	products: many(products),
	paymentIntents: many(paymentIntents),
	payments: many(payments),
	webhookEvents: many(webhookEvents),
	providerProductMappings: many(providerProductMappings),
	providerCodRemittances: many(providerCodRemittances),
	fulfillmentOrders: many(fulfillmentOrders),
	providerWalletLedgers: many(providerWalletLedger),
}));

export const sizeChartsRelations = relations(sizeCharts, ({many}) => ({
	products: many(products),
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({one}) => ({
	user: one(users, {
		fields: [passwordResetTokens.userId],
		references: [users.id]
	}),
}));

export const emailVerificationTokensRelations = relations(emailVerificationTokens, ({one}) => ({
	user: one(users, {
		fields: [emailVerificationTokens.userId],
		references: [users.id]
	}),
}));

export const loginAttemptsRelations = relations(loginAttempts, ({one}) => ({
	user: one(users, {
		fields: [loginAttempts.userId],
		references: [users.id]
	}),
}));

export const refreshTokensRelations = relations(refreshTokens, ({one}) => ({
	user: one(users, {
		fields: [refreshTokens.userId],
		references: [users.id]
	}),
}));

export const customerNotesRelations = relations(customerNotes, ({one}) => ({
	user: one(users, {
		fields: [customerNotes.authorId],
		references: [users.id]
	}),
	profile: one(profiles, {
		fields: [customerNotes.profileId],
		references: [profiles.id]
	}),
}));

export const staffInvitationsRelations = relations(staffInvitations, ({one}) => ({
	user: one(users, {
		fields: [staffInvitations.invitedBy],
		references: [users.id]
	}),
	role: one(roles, {
		fields: [staffInvitations.roleId],
		references: [roles.id]
	}),
}));

export const rolesRelations = relations(roles, ({many}) => ({
	staffInvitations: many(staffInvitations),
	rolePermissions: many(rolePermissions),
	userRoles: many(userRoles),
}));

export const auditLogsRelations = relations(auditLogs, ({one}) => ({
	user: one(users, {
		fields: [auditLogs.actorId],
		references: [users.id]
	}),
}));

export const productImagesRelations = relations(productImages, ({one}) => ({
	attributeValue: one(attributeValues, {
		fields: [productImages.colorValueId],
		references: [attributeValues.id]
	}),
	product: one(products, {
		fields: [productImages.productId],
		references: [products.id]
	}),
	productVariant: one(productVariants, {
		fields: [productImages.variantId],
		references: [productVariants.id]
	}),
}));

export const attributeValuesRelations = relations(attributeValues, ({one, many}) => ({
	productImages: many(productImages),
	attributeDefinition: one(attributeDefinitions, {
		fields: [attributeValues.definitionId],
		references: [attributeDefinitions.id]
	}),
	stylingValueAffinities_valueAId: many(stylingValueAffinity, {
		relationName: "stylingValueAffinity_valueAId_attributeValues_id"
	}),
	stylingValueAffinities_valueBId: many(stylingValueAffinity, {
		relationName: "stylingValueAffinity_valueBId_attributeValues_id"
	}),
	stylingEvents: many(stylingEvents),
	productAttributeLinkValues: many(productAttributeLinkValues),
	profileSizePreferences: many(profileSizePreferences),
}));

export const stockMovementsRelations = relations(stockMovements, ({one}) => ({
	order: one(orders, {
		fields: [stockMovements.orderId],
		references: [orders.id]
	}),
	orderItem: one(orderItems, {
		fields: [stockMovements.orderItemId],
		references: [orderItems.id]
	}),
	product: one(products, {
		fields: [stockMovements.productId],
		references: [products.id]
	}),
	productVariant: one(productVariants, {
		fields: [stockMovements.variantId],
		references: [productVariants.id]
	}),
}));

export const ordersRelations = relations(orders, ({one, many}) => ({
	stockMovements: many(stockMovements),
	paymentIntents: many(paymentIntents),
	orderItems: many(orderItems),
	payments: many(payments),
	refunds: many(refunds),
	returns_orderId: many(returns, {
		relationName: "returns_orderId_orders_id"
	}),
	returns_replacementOrderId: many(returns, {
		relationName: "returns_replacementOrderId_orders_id"
	}),
	shipments: many(shipments),
	fulfillmentOrders: many(fulfillmentOrders),
	supportTickets: many(supportTickets),
	discountCode: one(discountCodes, {
		fields: [orders.discountCodeId],
		references: [discountCodes.id]
	}),
	householdMember: one(householdMembers, {
		fields: [orders.forProfileId],
		references: [householdMembers.householdId]
	}),
	profile: one(profiles, {
		fields: [orders.forProfileId],
		references: [profiles.id]
	}),
	user: one(users, {
		fields: [orders.placedByUserId],
		references: [users.id]
	}),
	paymentDocuments: many(paymentDocuments),
	orderStatusHistories: many(orderStatusHistory),
	giftCardTransactions: many(giftCardTransactions),
}));

export const orderItemsRelations = relations(orderItems, ({one, many}) => ({
	stockMovements: many(stockMovements),
	order: one(orders, {
		fields: [orderItems.orderId],
		references: [orders.id]
	}),
	product: one(products, {
		fields: [orderItems.productId],
		references: [products.id]
	}),
	productVariant: one(productVariants, {
		fields: [orderItems.variantId],
		references: [productVariants.id]
	}),
	returnItems: many(returnItems),
	giftCards: many(giftCards),
	fulfillmentOrderItems: many(fulfillmentOrderItems),
}));

export const productDiscountsRelations = relations(productDiscounts, ({one}) => ({
	product: one(products, {
		fields: [productDiscounts.productId],
		references: [products.id]
	}),
}));

export const reviewsRelations = relations(reviews, ({one}) => ({
	product: one(products, {
		fields: [reviews.productId],
		references: [products.id]
	}),
	user: one(users, {
		fields: [reviews.userId],
		references: [users.id]
	}),
}));

export const paymentIntentsRelations = relations(paymentIntents, ({one, many}) => ({
	order: one(orders, {
		fields: [paymentIntents.orderId],
		references: [orders.id]
	}),
	integrationProvider: one(integrationProviders, {
		fields: [paymentIntents.provider],
		references: [integrationProviders.slug]
	}),
	paymentDocuments: many(paymentDocuments),
}));

export const cartsRelations = relations(carts, ({one, many}) => ({
	profile: one(profiles, {
		fields: [carts.forProfileId],
		references: [profiles.id]
	}),
	user: one(users, {
		fields: [carts.userId],
		references: [users.id]
	}),
	cartItems: many(cartItems),
	abandonedCarts: many(abandonedCarts),
}));

export const wishlistsRelations = relations(wishlists, ({one, many}) => ({
	user: one(users, {
		fields: [wishlists.userId],
		references: [users.id]
	}),
	wishlistItems: many(wishlistItems),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({one}) => ({
	product: one(products, {
		fields: [wishlistItems.productId],
		references: [products.id]
	}),
	wishlist: one(wishlists, {
		fields: [wishlistItems.wishlistId],
		references: [wishlists.id]
	}),
}));

export const cartItemsRelations = relations(cartItems, ({one}) => ({
	cart: one(carts, {
		fields: [cartItems.cartId],
		references: [carts.id]
	}),
	product: one(products, {
		fields: [cartItems.productId],
		references: [products.id]
	}),
	productVariant: one(productVariants, {
		fields: [cartItems.variantId],
		references: [productVariants.id]
	}),
}));

export const paymentsRelations = relations(payments, ({one, many}) => ({
	order: one(orders, {
		fields: [payments.orderId],
		references: [orders.id]
	}),
	integrationProvider: one(integrationProviders, {
		fields: [payments.provider],
		references: [integrationProviders.slug]
	}),
	refunds: many(refunds),
}));

export const refundsRelations = relations(refunds, ({one, many}) => ({
	user: one(users, {
		fields: [refunds.actor],
		references: [users.id]
	}),
	order: one(orders, {
		fields: [refunds.orderId],
		references: [orders.id]
	}),
	payment: one(payments, {
		fields: [refunds.paymentId],
		references: [payments.id]
	}),
	returns: many(returns),
}));

export const returnsRelations = relations(returns, ({one, many}) => ({
	user_decidedBy: one(users, {
		fields: [returns.decidedBy],
		references: [users.id],
		relationName: "returns_decidedBy_users_id"
	}),
	order_orderId: one(orders, {
		fields: [returns.orderId],
		references: [orders.id],
		relationName: "returns_orderId_orders_id"
	}),
	refund: one(refunds, {
		fields: [returns.refundId],
		references: [refunds.id]
	}),
	order_replacementOrderId: one(orders, {
		fields: [returns.replacementOrderId],
		references: [orders.id],
		relationName: "returns_replacementOrderId_orders_id"
	}),
	profile: one(profiles, {
		fields: [returns.requestedByProfileId],
		references: [profiles.id]
	}),
	user_requestedByUserId: one(users, {
		fields: [returns.requestedByUserId],
		references: [users.id],
		relationName: "returns_requestedByUserId_users_id"
	}),
	returnStatusHistories: many(returnStatusHistory),
	returnItems: many(returnItems),
	fulfillmentClaims: many(fulfillmentClaims),
}));

export const returnStatusHistoryRelations = relations(returnStatusHistory, ({one}) => ({
	return: one(returns, {
		fields: [returnStatusHistory.returnId],
		references: [returns.id]
	}),
}));

export const returnItemsRelations = relations(returnItems, ({one}) => ({
	productVariant: one(productVariants, {
		fields: [returnItems.exchangeVariantId],
		references: [productVariants.id]
	}),
	orderItem: one(orderItems, {
		fields: [returnItems.orderItemId],
		references: [orderItems.id]
	}),
	return: one(returns, {
		fields: [returnItems.returnId],
		references: [returns.id]
	}),
}));

export const shipmentsRelations = relations(shipments, ({one, many}) => ({
	fulfillmentOrder: one(fulfillmentOrders, {
		fields: [shipments.fulfillmentOrderId],
		references: [fulfillmentOrders.id]
	}),
	order: one(orders, {
		fields: [shipments.orderId],
		references: [orders.id]
	}),
	shipmentEvents: many(shipmentEvents),
}));

export const fulfillmentOrdersRelations = relations(fulfillmentOrders, ({one, many}) => ({
	shipments: many(shipments),
	providerCodRemittance: one(providerCodRemittances, {
		fields: [fulfillmentOrders.codRemittanceId],
		references: [providerCodRemittances.id]
	}),
	order: one(orders, {
		fields: [fulfillmentOrders.orderId],
		references: [orders.id]
	}),
	integrationProvider: one(integrationProviders, {
		fields: [fulfillmentOrders.providerId],
		references: [integrationProviders.id]
	}),
	fulfillmentOrderItems: many(fulfillmentOrderItems),
	providerWalletLedgers: many(providerWalletLedger),
	fulfillmentClaims: many(fulfillmentClaims),
}));

export const shipmentEventsRelations = relations(shipmentEvents, ({one}) => ({
	shipment: one(shipments, {
		fields: [shipmentEvents.shipmentId],
		references: [shipments.id]
	}),
}));

export const importJobsRelations = relations(importJobs, ({one}) => ({
	user: one(users, {
		fields: [importJobs.createdBy],
		references: [users.id]
	}),
}));

export const idempotencyKeysRelations = relations(idempotencyKeys, ({one}) => ({
	user: one(users, {
		fields: [idempotencyKeys.userId],
		references: [users.id]
	}),
}));

export const webhookEventsRelations = relations(webhookEvents, ({one}) => ({
	integrationProvider: one(integrationProviders, {
		fields: [webhookEvents.provider],
		references: [integrationProviders.slug]
	}),
}));

export const mediaRelations = relations(media, ({one, many}) => ({
	user: one(users, {
		fields: [media.uploadedBy],
		references: [users.id]
	}),
	blogAuthors: many(blogAuthors),
	blogs_coverMediaId: many(blogs, {
		relationName: "blogs_coverMediaId_media_id"
	}),
	blogs_ogMediaId: many(blogs, {
		relationName: "blogs_ogMediaId_media_id"
	}),
	designAssets: many(designAssets),
	blogPostMedias: many(blogPostMedia),
}));

export const blogAuthorsRelations = relations(blogAuthors, ({one, many}) => ({
	media: one(media, {
		fields: [blogAuthors.avatarMediaId],
		references: [media.id]
	}),
	user: one(users, {
		fields: [blogAuthors.userId],
		references: [users.id]
	}),
	blogs: many(blogs),
}));

export const blogsRelations = relations(blogs, ({one, many}) => ({
	blogAuthor: one(blogAuthors, {
		fields: [blogs.authorId],
		references: [blogAuthors.id]
	}),
	blogCategory: one(blogCategories, {
		fields: [blogs.categoryId],
		references: [blogCategories.id]
	}),
	media_coverMediaId: one(media, {
		fields: [blogs.coverMediaId],
		references: [media.id],
		relationName: "blogs_coverMediaId_media_id"
	}),
	user_createdBy: one(users, {
		fields: [blogs.createdBy],
		references: [users.id],
		relationName: "blogs_createdBy_users_id"
	}),
	media_ogMediaId: one(media, {
		fields: [blogs.ogMediaId],
		references: [media.id],
		relationName: "blogs_ogMediaId_media_id"
	}),
	user_updatedBy: one(users, {
		fields: [blogs.updatedBy],
		references: [users.id],
		relationName: "blogs_updatedBy_users_id"
	}),
	blogRevisions: many(blogRevisions),
	blogSlugHistories: many(blogSlugHistory),
	blogPostTags: many(blogPostTags),
	blogPostMedias: many(blogPostMedia),
}));

export const blogCategoriesRelations = relations(blogCategories, ({many}) => ({
	blogs: many(blogs),
}));

export const blogRevisionsRelations = relations(blogRevisions, ({one}) => ({
	blog: one(blogs, {
		fields: [blogRevisions.blogId],
		references: [blogs.id]
	}),
	user: one(users, {
		fields: [blogRevisions.createdBy],
		references: [users.id]
	}),
}));

export const blogSlugHistoryRelations = relations(blogSlugHistory, ({one}) => ({
	blog: one(blogs, {
		fields: [blogSlugHistory.blogId],
		references: [blogs.id]
	}),
}));

export const designAssetsRelations = relations(designAssets, ({one}) => ({
	media: one(media, {
		fields: [designAssets.mediaId],
		references: [media.id]
	}),
	user: one(users, {
		fields: [designAssets.uploadedBy],
		references: [users.id]
	}),
}));

export const newsletterSubscribersRelations = relations(newsletterSubscribers, ({one}) => ({
	user: one(users, {
		fields: [newsletterSubscribers.userId],
		references: [users.id]
	}),
}));

export const storeSettingsRelations = relations(storeSettings, ({one}) => ({
	user: one(users, {
		fields: [storeSettings.updatedBy],
		references: [users.id]
	}),
}));

export const faqsRelations = relations(faqs, ({one}) => ({
	category: one(categories, {
		fields: [faqs.categoryId],
		references: [categories.id]
	}),
	user: one(users, {
		fields: [faqs.createdBy],
		references: [users.id]
	}),
	product: one(products, {
		fields: [faqs.productId],
		references: [products.id]
	}),
}));

export const giftCardsRelations = relations(giftCards, ({one, many}) => ({
	user: one(users, {
		fields: [giftCards.issuedBy],
		references: [users.id]
	}),
	orderItem: one(orderItems, {
		fields: [giftCards.purchasedOrderItemId],
		references: [orderItems.id]
	}),
	giftCardTransactions: many(giftCardTransactions),
}));

export const stockAlertSubscriptionsRelations = relations(stockAlertSubscriptions, ({one}) => ({
	product: one(products, {
		fields: [stockAlertSubscriptions.productId],
		references: [products.id]
	}),
	user: one(users, {
		fields: [stockAlertSubscriptions.userId],
		references: [users.id]
	}),
	productVariant: one(productVariants, {
		fields: [stockAlertSubscriptions.variantId],
		references: [productVariants.id]
	}),
}));

export const providerProductMappingsRelations = relations(providerProductMappings, ({one}) => ({
	integrationProvider: one(integrationProviders, {
		fields: [providerProductMappings.providerId],
		references: [integrationProviders.id]
	}),
	productVariant: one(productVariants, {
		fields: [providerProductMappings.variantId],
		references: [productVariants.id]
	}),
}));

export const providerCodRemittancesRelations = relations(providerCodRemittances, ({one, many}) => ({
	integrationProvider: one(integrationProviders, {
		fields: [providerCodRemittances.providerId],
		references: [integrationProviders.id]
	}),
	fulfillmentOrders: many(fulfillmentOrders),
	providerWalletLedgers: many(providerWalletLedger),
}));

export const fulfillmentOrderItemsRelations = relations(fulfillmentOrderItems, ({one}) => ({
	fulfillmentOrder: one(fulfillmentOrders, {
		fields: [fulfillmentOrderItems.fulfillmentOrderId],
		references: [fulfillmentOrders.id]
	}),
	orderItem: one(orderItems, {
		fields: [fulfillmentOrderItems.orderItemId],
		references: [orderItems.id]
	}),
}));

export const providerWalletLedgerRelations = relations(providerWalletLedger, ({one}) => ({
	providerCodRemittance: one(providerCodRemittances, {
		fields: [providerWalletLedger.codRemittanceId],
		references: [providerCodRemittances.id]
	}),
	fulfillmentOrder: one(fulfillmentOrders, {
		fields: [providerWalletLedger.fulfillmentOrderId],
		references: [fulfillmentOrders.id]
	}),
	integrationProvider: one(integrationProviders, {
		fields: [providerWalletLedger.providerId],
		references: [integrationProviders.id]
	}),
}));

export const attributeDefinitionsRelations = relations(attributeDefinitions, ({many}) => ({
	attributeValues: many(attributeValues),
	stylingValueAffinities: many(stylingValueAffinity),
	productAttributeLinkValues: many(productAttributeLinkValues),
	productAttributeLinks: many(productAttributeLinks),
	profileSizePreferences: many(profileSizePreferences),
}));

export const fulfillmentClaimsRelations = relations(fulfillmentClaims, ({one}) => ({
	user: one(users, {
		fields: [fulfillmentClaims.createdBy],
		references: [users.id]
	}),
	fulfillmentOrder: one(fulfillmentOrders, {
		fields: [fulfillmentClaims.fulfillmentOrderId],
		references: [fulfillmentOrders.id]
	}),
	return: one(returns, {
		fields: [fulfillmentClaims.returnId],
		references: [returns.id]
	}),
}));

export const householdInvitationsRelations = relations(householdInvitations, ({one}) => ({
	household: one(households, {
		fields: [householdInvitations.householdId],
		references: [households.id]
	}),
	user: one(users, {
		fields: [householdInvitations.invitedBy],
		references: [users.id]
	}),
	profile: one(profiles, {
		fields: [householdInvitations.profileId],
		references: [profiles.id]
	}),
}));

export const householdsRelations = relations(households, ({many}) => ({
	householdInvitations: many(householdInvitations),
	householdMembers: many(householdMembers),
}));

export const addressesRelations = relations(addresses, ({one}) => ({
	profile: one(profiles, {
		fields: [addresses.profileId],
		references: [profiles.id]
	}),
}));

export const stylingCategorySlotsRelations = relations(stylingCategorySlots, ({one}) => ({
	category: one(categories, {
		fields: [stylingCategorySlots.categoryId],
		references: [categories.id]
	}),
	stylingSlot: one(stylingSlots, {
		fields: [stylingCategorySlots.slotId],
		references: [stylingSlots.id]
	}),
}));

export const stylingSlotsRelations = relations(stylingSlots, ({many}) => ({
	stylingCategorySlots: many(stylingCategorySlots),
	stylingSlotRules_sourceSlotId: many(stylingSlotRules, {
		relationName: "stylingSlotRules_sourceSlotId_stylingSlots_id"
	}),
	stylingSlotRules_targetSlotId: many(stylingSlotRules, {
		relationName: "stylingSlotRules_targetSlotId_stylingSlots_id"
	}),
	stylingEvents: many(stylingEvents),
}));

export const stylingSlotRulesRelations = relations(stylingSlotRules, ({one}) => ({
	stylingSlot_sourceSlotId: one(stylingSlots, {
		fields: [stylingSlotRules.sourceSlotId],
		references: [stylingSlots.id],
		relationName: "stylingSlotRules_sourceSlotId_stylingSlots_id"
	}),
	stylingSlot_targetSlotId: one(stylingSlots, {
		fields: [stylingSlotRules.targetSlotId],
		references: [stylingSlots.id],
		relationName: "stylingSlotRules_targetSlotId_stylingSlots_id"
	}),
}));

export const stylingValueAffinityRelations = relations(stylingValueAffinity, ({one}) => ({
	attributeDefinition: one(attributeDefinitions, {
		fields: [stylingValueAffinity.definitionId],
		references: [attributeDefinitions.id]
	}),
	attributeValue_valueAId: one(attributeValues, {
		fields: [stylingValueAffinity.valueAId],
		references: [attributeValues.id],
		relationName: "stylingValueAffinity_valueAId_attributeValues_id"
	}),
	attributeValue_valueBId: one(attributeValues, {
		fields: [stylingValueAffinity.valueBId],
		references: [attributeValues.id],
		relationName: "stylingValueAffinity_valueBId_attributeValues_id"
	}),
}));

export const stylingOverridesRelations = relations(stylingOverrides, ({one}) => ({
	user: one(users, {
		fields: [stylingOverrides.createdBy],
		references: [users.id]
	}),
	product_sourceProductId: one(products, {
		fields: [stylingOverrides.sourceProductId],
		references: [products.id],
		relationName: "stylingOverrides_sourceProductId_products_id"
	}),
	product_targetProductId: one(products, {
		fields: [stylingOverrides.targetProductId],
		references: [products.id],
		relationName: "stylingOverrides_targetProductId_products_id"
	}),
}));

export const stylingEventsRelations = relations(stylingEvents, ({one}) => ({
	attributeValue: one(attributeValues, {
		fields: [stylingEvents.colorValueId],
		references: [attributeValues.id]
	}),
	product_relatedProductId: one(products, {
		fields: [stylingEvents.relatedProductId],
		references: [products.id],
		relationName: "stylingEvents_relatedProductId_products_id"
	}),
	stylingSlot: one(stylingSlots, {
		fields: [stylingEvents.slotId],
		references: [stylingSlots.id]
	}),
	product_sourceProductId: one(products, {
		fields: [stylingEvents.sourceProductId],
		references: [products.id],
		relationName: "stylingEvents_sourceProductId_products_id"
	}),
	user: one(users, {
		fields: [stylingEvents.userId],
		references: [users.id]
	}),
}));

export const analyticsSessionsRelations = relations(analyticsSessions, ({one}) => ({
	user: one(users, {
		fields: [analyticsSessions.userId],
		references: [users.id]
	}),
}));

export const abandonedCartsRelations = relations(abandonedCarts, ({one}) => ({
	cart: one(carts, {
		fields: [abandonedCarts.cartId],
		references: [carts.id]
	}),
	user: one(users, {
		fields: [abandonedCarts.userId],
		references: [users.id]
	}),
}));

export const supportTicketsRelations = relations(supportTickets, ({one, many}) => ({
	user_assignedTo: one(users, {
		fields: [supportTickets.assignedTo],
		references: [users.id],
		relationName: "supportTickets_assignedTo_users_id"
	}),
	order: one(orders, {
		fields: [supportTickets.orderId],
		references: [orders.id]
	}),
	user_userId: one(users, {
		fields: [supportTickets.userId],
		references: [users.id],
		relationName: "supportTickets_userId_users_id"
	}),
	supportMessages: many(supportMessages),
}));

export const supportMessagesRelations = relations(supportMessages, ({one}) => ({
	user: one(users, {
		fields: [supportMessages.staffId],
		references: [users.id]
	}),
	supportTicket: one(supportTickets, {
		fields: [supportMessages.ticketId],
		references: [supportTickets.id]
	}),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
}));

export const discountCodesRelations = relations(discountCodes, ({many}) => ({
	orders: many(orders),
}));

export const householdMembersRelations = relations(householdMembers, ({one, many}) => ({
	orders: many(orders),
	household: one(households, {
		fields: [householdMembers.householdId],
		references: [households.id]
	}),
	profile: one(profiles, {
		fields: [householdMembers.profileId],
		references: [profiles.id]
	}),
}));

export const paymentDocumentsRelations = relations(paymentDocuments, ({one}) => ({
	order: one(orders, {
		fields: [paymentDocuments.orderId],
		references: [orders.id]
	}),
	paymentIntent: one(paymentIntents, {
		fields: [paymentDocuments.paymentIntentId],
		references: [paymentIntents.id]
	}),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({one}) => ({
	order: one(orders, {
		fields: [orderStatusHistory.orderId],
		references: [orders.id]
	}),
}));

export const giftCardTransactionsRelations = relations(giftCardTransactions, ({one}) => ({
	giftCard: one(giftCards, {
		fields: [giftCardTransactions.giftCardId],
		references: [giftCards.id]
	}),
	order: one(orders, {
		fields: [giftCardTransactions.orderId],
		references: [orders.id]
	}),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({one}) => ({
	permission: one(permissions, {
		fields: [rolePermissions.permissionId],
		references: [permissions.id]
	}),
	role: one(roles, {
		fields: [rolePermissions.roleId],
		references: [roles.id]
	}),
}));

export const permissionsRelations = relations(permissions, ({many}) => ({
	rolePermissions: many(rolePermissions),
}));

export const userRolesRelations = relations(userRoles, ({one}) => ({
	role: one(roles, {
		fields: [userRoles.roleId],
		references: [roles.id]
	}),
	user: one(users, {
		fields: [userRoles.userId],
		references: [users.id]
	}),
}));

export const blogPostTagsRelations = relations(blogPostTags, ({one}) => ({
	blog: one(blogs, {
		fields: [blogPostTags.blogId],
		references: [blogs.id]
	}),
	blogTag: one(blogTags, {
		fields: [blogPostTags.tagId],
		references: [blogTags.id]
	}),
}));

export const blogTagsRelations = relations(blogTags, ({many}) => ({
	blogPostTags: many(blogPostTags),
}));

export const collectionProductsRelations = relations(collectionProducts, ({one}) => ({
	collection: one(collections, {
		fields: [collectionProducts.collectionId],
		references: [collections.id]
	}),
	product: one(products, {
		fields: [collectionProducts.productId],
		references: [products.id]
	}),
}));

export const collectionsRelations = relations(collections, ({many}) => ({
	collectionProducts: many(collectionProducts),
}));

export const blogPostMediaRelations = relations(blogPostMedia, ({one}) => ({
	blog: one(blogs, {
		fields: [blogPostMedia.blogId],
		references: [blogs.id]
	}),
	media: one(media, {
		fields: [blogPostMedia.mediaId],
		references: [media.id]
	}),
}));

export const productVariantAttributeValuesRelations = relations(productVariantAttributeValues, ({one}) => ({
	productAttributeLinkValue: one(productAttributeLinkValues, {
		fields: [productVariantAttributeValues.productId],
		references: [productAttributeLinkValues.productId]
	}),
	productAttributeLink: one(productAttributeLinks, {
		fields: [productVariantAttributeValues.productId],
		references: [productAttributeLinks.productId]
	}),
	productVariant: one(productVariants, {
		fields: [productVariantAttributeValues.variantId],
		references: [productVariants.id]
	}),
}));

export const productAttributeLinkValuesRelations = relations(productAttributeLinkValues, ({one, many}) => ({
	productVariantAttributeValues: many(productVariantAttributeValues),
	attributeDefinition: one(attributeDefinitions, {
		fields: [productAttributeLinkValues.definitionId],
		references: [attributeDefinitions.id]
	}),
	product: one(products, {
		fields: [productAttributeLinkValues.productId],
		references: [products.id]
	}),
	attributeValue: one(attributeValues, {
		fields: [productAttributeLinkValues.valueId],
		references: [attributeValues.id]
	}),
}));

export const productAttributeLinksRelations = relations(productAttributeLinks, ({one, many}) => ({
	productVariantAttributeValues: many(productVariantAttributeValues),
	attributeDefinition: one(attributeDefinitions, {
		fields: [productAttributeLinks.definitionId],
		references: [attributeDefinitions.id]
	}),
	product: one(products, {
		fields: [productAttributeLinks.productId],
		references: [products.id]
	}),
}));

export const profileSizePreferencesRelations = relations(profileSizePreferences, ({one}) => ({
	category: one(categories, {
		fields: [profileSizePreferences.categoryId],
		references: [categories.id]
	}),
	profile: one(profiles, {
		fields: [profileSizePreferences.profileId],
		references: [profiles.id]
	}),
	attributeDefinition: one(attributeDefinitions, {
		fields: [profileSizePreferences.sizeDefinitionId],
		references: [attributeDefinitions.id]
	}),
	attributeValue: one(attributeValues, {
		fields: [profileSizePreferences.sizeDefinitionId],
		references: [attributeValues.id]
	}),
}));

export const stylingCoPurchaseRelations = relations(stylingCoPurchase, ({one}) => ({
	product_productAId: one(products, {
		fields: [stylingCoPurchase.productAId],
		references: [products.id],
		relationName: "stylingCoPurchase_productAId_products_id"
	}),
	product_productBId: one(products, {
		fields: [stylingCoPurchase.productBId],
		references: [products.id],
		relationName: "stylingCoPurchase_productBId_products_id"
	}),
}));