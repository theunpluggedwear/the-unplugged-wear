import { pgTable, uuid, varchar, jsonb, timestamp, text, index, char, unique, boolean, integer, foreignKey, check, numeric, date, uniqueIndex, smallint, inet, bigint, primaryKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import { tsvector } from '../types.ts';



export const sizeCharts = pgTable("size_charts", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 150 }).notNull(),
	rows: jsonb().default([]).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	columns: text().array().default([""]).notNull(),
});

export const rateLimitHits = pgTable("rate_limit_hits", {
	id: uuid().primaryKey().notNull(),
	bucket: varchar({ length: 50 }).notNull(),
	keyHash: char("key_hash", { length: 64 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_rate_limit_hits_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_rate_limit_hits_lookup").using("btree", table.bucket.asc().nullsLast().op("text_ops"), table.keyHash.asc().nullsLast().op("timestamptz_ops"), table.createdAt.desc().nullsFirst().op("text_ops")),
]);

export const brands = pgTable("brands", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 150 }).notNull(),
	slug: varchar({ length: 180 }).notNull(),
	logoUrl: varchar("logo_url", { length: 2048 }),
	description: text(),
	isActive: boolean("is_active").default(true).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("brands_slug_key").on(table.slug),
]);

export const productSourceRows = pgTable("product_source_rows", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	sourceSerialNo: integer("source_serial_no").notNull(),
	sourceRowNo: integer("source_row_no").notNull(),
	rawData: jsonb("raw_data").default({}).notNull(),
	importedAt: timestamp("imported_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_product_source_rows_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_product_source_rows_serial").using("btree", table.sourceSerialNo.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_source_rows_product_id_fkey"
		}).onDelete("cascade"),
	unique("product_source_rows_product_id_source_serial_no_key").on(table.productId, table.sourceSerialNo),
	check("product_source_rows_source_row_no_check", sql`source_row_no > 0`),
	check("product_source_rows_source_serial_no_check", sql`source_serial_no > 0`),
]);

export const productVariants = pgTable("product_variants", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	sourceRowId: uuid("source_row_id"),
	sku: varchar({ length: 64 }).notNull(),
	variantKey: varchar("variant_key", { length: 255 }),
	price: numeric({ precision: 12, scale:  2 }).notNull(),
	priceOverridden: boolean("price_overridden").default(false).notNull(),
	stock: integer().default(0).notNull(),
	weightG: integer("weight_g"),
	shippingWeightG: integer("shipping_weight_g"),
	dimensions: varchar({ length: 50 }),
	imageUrl: varchar("image_url", { length: 2048 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_product_variants_active").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_active`),
	index("idx_product_variants_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_product_variants_source_row_id").using("btree", table.sourceRowId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_variants_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sourceRowId],
			foreignColumns: [productSourceRows.id],
			name: "product_variants_source_row_id_fkey"
		}).onDelete("set null"),
	unique("product_variants_sku_key").on(table.sku),
	unique("product_variants_id_product_id_key").on(table.id, table.productId),
	unique("product_variants_product_id_variant_key_key").on(table.productId, table.variantKey),
	check("product_variants_price_check", sql`price >= (0)::numeric`),
	check("product_variants_shipping_weight_g_check", sql`shipping_weight_g >= 0`),
	check("product_variants_stock_check", sql`stock >= 0`),
	check("product_variants_weight_g_check", sql`weight_g >= 0`),
]);

export const users = pgTable("users", {
	id: uuid().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	passwordHash: varchar("password_hash", { length: 255 }),
	status: varchar({ length: 20 }).default('active').notNull(),
	lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: 'string' }),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	unique("users_email_key").on(table.email),
	check("users_email_lowercase", sql`(email)::text = lower((email)::text)`),
	check("users_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'active'::character varying, 'disabled'::character varying])::text[])`),
]);

export const profiles = pgTable("profiles", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id"),
	firstName: varchar("first_name", { length: 100 }).notNull(),
	lastName: varchar("last_name", { length: 100 }).notNull(),
	phone: varchar({ length: 20 }),
	dateOfBirth: date("date_of_birth"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "profiles_user_id_fkey"
		}).onDelete("cascade"),
	unique("profiles_user_id_key").on(table.userId),
]);

export const roles = pgTable("roles", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 50 }).notNull(),
	slug: varchar({ length: 50 }).notNull(),
	description: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("roles_slug_key").on(table.slug),
]);

export const permissions = pgTable("permissions", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	slug: varchar({ length: 100 }).notNull(),
	description: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("permissions_slug_key").on(table.slug),
]);

export const products = pgTable("products", {
	id: uuid().primaryKey().notNull(),
	sku: varchar({ length: 64 }).notNull(),
	name: varchar({ length: 255 }).notNull(),
	slug: varchar({ length: 280 }).notNull(),
	styleCode: varchar("style_code", { length: 50 }),
	shortDescription: varchar("short_description", { length: 500 }),
	description: text(),
	categoryId: uuid("category_id"),
	brandId: uuid("brand_id"),
	sizeChartId: uuid("size_chart_id"),
	price: numeric({ precision: 12, scale:  2 }).notNull(),
	basePrice: numeric("base_price", { precision: 12, scale:  2 }),
	compareAtPrice: numeric("compare_at_price", { precision: 12, scale:  2 }),
	stock: integer().default(0).notNull(),
	productKind: varchar("product_kind", { length: 20 }).default('physical').notNull(),
	exchangePolicy: varchar("exchange_policy", { length: 20 }).default('defects_only').notNull(),
	lowStockThreshold: integer("low_stock_threshold"),
	status: varchar({ length: 20 }).default('draft').notNull(),
	partnerProvider: varchar("partner_provider", { length: 30 }),
	partnerAvailability: varchar("partner_availability", { length: 20 }),
	tags: varchar({ length: 50 }).array(),
	photoSettings: jsonb("photo_settings").default({}).notNull(),
	source: varchar({ length: 20 }).default('local').notNull(),
	externalId: varchar("external_id", { length: 255 }),
	internalSerialNo: integer("internal_serial_no"),
	sourceGroupKey: varchar("source_group_key", { length: 255 }),
	weightG: integer("weight_g"),
	shippingWeightG: integer("shipping_weight_g"),
	dimensions: varchar({ length: 50 }),
	fabricSpec: varchar("fabric_spec", { length: 255 }),
	cut: varchar({ length: 255 }),
	modelDims: varchar("model_dims", { length: 255 }),
	careInstructions: text("care_instructions"),
	gender: varchar({ length: 20 }),
	taxRate: numeric("tax_rate", { precision: 5, scale:  2 }),
	hsnCode: varchar("hsn_code", { length: 12 }),
	monogramEnabled: boolean("monogram_enabled").default(false).notNull(),
	monogramMaxChars: smallint("monogram_max_chars").default(3).notNull(),
	monogramUpcharge: numeric("monogram_upcharge", { precision: 12, scale:  2 }).default('0').notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	searchVector: tsvector("search_vector").generatedAlwaysAs(sql`to_tsvector('english'::regconfig, (((((name)::text || ' '::text) || (COALESCE(short_description, ''::character varying))::text) || ' '::text) || COALESCE(description, ''::text)))`),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	productType: varchar("product_type", { length: 20 }),
	variantLabel: varchar("variant_label", { length: 50 }),
	details: text().array().default([""]).notNull(),
	composition: varchar({ length: 500 }),
	specTable: jsonb("spec_table"),
	priceIsDraft: boolean("price_is_draft").default(false).notNull(),
	slugAliases: varchar("slug_aliases", { length: 280 }).array().default([""]).notNull(),
	badge: varchar({ length: 60 }),
}, (table) => [
	index("idx_products_active").using("btree", table.status.asc().nullsLast().op("text_ops")).where(sql`((status)::text = 'active'::text)`),
	index("idx_products_active_price").using("btree", table.status.asc().nullsLast().op("numeric_ops"), table.price.asc().nullsLast().op("text_ops")).where(sql`((status)::text = 'active'::text)`),
	index("idx_products_brand_id").using("btree", table.brandId.asc().nullsLast().op("uuid_ops")),
	index("idx_products_category_id").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops")),
	index("idx_products_internal_serial_no").using("btree", table.internalSerialNo.asc().nullsLast().op("int4_ops")).where(sql`(internal_serial_no IS NOT NULL)`),
	index("idx_products_partner").using("btree", table.partnerProvider.asc().nullsLast().op("text_ops"), table.partnerAvailability.asc().nullsLast().op("text_ops")).where(sql`(((status)::text = 'active'::text) AND (partner_provider IS NOT NULL))`),
	index("idx_products_search_vector").using("gin", table.searchVector.asc().nullsLast().op("tsvector_ops")),
	index("idx_products_tags").using("gin", table.tags.asc().nullsLast().op("array_ops")),
	uniqueIndex("products_source_external_key").using("btree", table.source.asc().nullsLast().op("text_ops"), table.externalId.asc().nullsLast().op("text_ops")).where(sql`(external_id IS NOT NULL)`),
	uniqueIndex("products_source_group_key").using("btree", table.source.asc().nullsLast().op("text_ops"), table.sourceGroupKey.asc().nullsLast().op("text_ops")).where(sql`(source_group_key IS NOT NULL)`),
	foreignKey({
			columns: [table.brandId],
			foreignColumns: [brands.id],
			name: "products_brand_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "products_category_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.partnerProvider],
			foreignColumns: [integrationProviders.slug],
			name: "products_partner_provider_fk"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.sizeChartId],
			foreignColumns: [sizeCharts.id],
			name: "products_size_chart_id_fkey"
		}).onDelete("set null"),
	unique("products_sku_key").on(table.sku),
	unique("products_slug_key").on(table.slug),
	check("products_base_price_check", sql`base_price >= (0)::numeric`),
	check("products_compare_at_price_check", sql`compare_at_price >= (0)::numeric`),
	check("products_exchange_policy_check", sql`(exchange_policy)::text = ANY ((ARRAY['defects_only'::character varying, 'exchangeable'::character varying, 'none'::character varying])::text[])`),
	check("products_gender_check", sql`(gender)::text = ANY ((ARRAY['Female'::character varying, 'Male'::character varying, 'Unisex'::character varying, 'Kids'::character varying, 'Boy'::character varying, 'Girl'::character varying])::text[])`),
	check("products_hsn_code_check", sql`(hsn_code IS NULL) OR ((hsn_code)::text ~ '^[0-9]{4,8}$'::text)`),
	check("products_internal_serial_no_check", sql`internal_serial_no > 0`),
	check("products_low_stock_threshold_check", sql`low_stock_threshold >= 0`),
	check("products_monogram_max_chars_check", sql`monogram_max_chars >= 1`),
	check("products_monogram_upcharge_check", sql`monogram_upcharge >= (0)::numeric`),
	check("products_partner_availability_check", sql`(partner_availability)::text = ANY ((ARRAY['ready_to_print'::character varying, 'partner_delayed'::character varying, 'discontinued'::character varying])::text[])`),
	check("products_price_check", sql`price >= (0)::numeric`),
	check("products_product_kind_check", sql`(product_kind)::text = ANY ((ARRAY['physical'::character varying, 'gift_card'::character varying])::text[])`),
	check("products_product_type_check", sql`(product_type)::text = ANY ((ARRAY['apparel'::character varying, 'kids-apparel'::character varying, 'pet'::character varying, 'drinkware'::character varying, 'wall-art'::character varying, 'phone-case'::character varying, 'bag'::character varying, 'stationery'::character varying, 'home'::character varying])::text[])`),
	check("products_shipping_weight_g_check", sql`shipping_weight_g >= 0`),
	check("products_source_check", sql`(source)::text = ANY ((ARRAY['local'::character varying, 'csv'::character varying, 'shopify'::character varying, 'bigcommerce'::character varying, 'odoo'::character varying])::text[])`),
	check("products_status_check", sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'active'::character varying, 'archived'::character varying])::text[])`),
	check("products_stock_check", sql`stock >= 0`),
	check("products_tax_rate_check", sql`tax_rate >= (0)::numeric`),
	check("products_weight_g_check", sql`weight_g >= 0`),
]);

export const passwordResetTokens = pgTable("password_reset_tokens", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	tokenHash: varchar("token_hash", { length: 255 }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_password_reset_tokens_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_password_reset_tokens_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "password_reset_tokens_user_id_fkey"
		}).onDelete("cascade"),
	unique("password_reset_tokens_token_hash_key").on(table.tokenHash),
]);

export const emailVerificationTokens = pgTable("email_verification_tokens", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	email: varchar({ length: 255 }).notNull(),
	tokenHash: varchar("token_hash", { length: 255 }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_email_verification_tokens_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	index("idx_email_verification_tokens_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_email_verification_tokens_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "email_verification_tokens_user_id_fkey"
		}).onDelete("cascade"),
	unique("email_verification_tokens_token_hash_key").on(table.tokenHash),
]);

export const loginAttempts = pgTable("login_attempts", {
	id: uuid().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	ipAddress: inet("ip_address"),
	userId: uuid("user_id"),
	succeeded: boolean().default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_login_attempts_email_time").using("btree", table.email.asc().nullsLast().op("text_ops"), table.createdAt.desc().nullsFirst().op("text_ops")),
	index("idx_login_attempts_ip_time").using("btree", table.ipAddress.asc().nullsLast().op("inet_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")).where(sql`(ip_address IS NOT NULL)`),
	index("idx_login_attempts_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "login_attempts_user_id_fkey"
		}).onDelete("set null"),
]);

export const refreshTokens = pgTable("refresh_tokens", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	tokenHash: varchar("token_hash", { length: 255 }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	revokedAt: timestamp("revoked_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	familyId: uuid("family_id").notNull(),
	app: varchar({ length: 10 }).notNull(),
	rotatedAt: timestamp("rotated_at", { withTimezone: true, mode: 'string' }),
	userAgent: varchar("user_agent", { length: 255 }),
}, (table) => [
	index("idx_refresh_tokens_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_refresh_tokens_family").using("btree", table.familyId.asc().nullsLast().op("uuid_ops")),
	index("idx_refresh_tokens_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "refresh_tokens_user_id_fkey"
		}).onDelete("cascade"),
	unique("refresh_tokens_token_hash_key").on(table.tokenHash),
	check("refresh_tokens_app_check", sql`(app)::text = ANY ((ARRAY['storefront'::character varying, 'admin'::character varying])::text[])`),
]);

export const customerNotes = pgTable("customer_notes", {
	id: uuid().primaryKey().notNull(),
	profileId: uuid("profile_id").notNull(),
	authorId: uuid("author_id").notNull(),
	note: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_customer_notes_profile_id").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [users.id],
			name: "customer_notes_author_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [profiles.id],
			name: "customer_notes_profile_id_fkey"
		}).onDelete("cascade"),
]);

export const staffInvitations = pgTable("staff_invitations", {
	id: uuid().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	roleId: uuid("role_id").notNull(),
	tokenHash: varchar("token_hash", { length: 255 }).notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	invitedBy: uuid("invited_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_staff_invitations_email").using("btree", table.email.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_pending_staff_invitation_per_email").using("btree", sql`lower((email)::text)`).where(sql`((status)::text = 'pending'::text)`),
	foreignKey({
			columns: [table.invitedBy],
			foreignColumns: [users.id],
			name: "staff_invitations_invited_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "staff_invitations_role_id_fkey"
		}).onDelete("restrict"),
	unique("staff_invitations_token_hash_key").on(table.tokenHash),
	check("staff_invitations_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'accepted'::character varying, 'expired'::character varying, 'revoked'::character varying])::text[])`),
]);

export const auditLogs = pgTable("audit_logs", {
	id: uuid().primaryKey().notNull(),
	actorId: uuid("actor_id"),
	action: varchar({ length: 100 }).notNull(),
	entity: varchar({ length: 100 }).notNull(),
	entityId: uuid("entity_id"),
	diff: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_audit_logs_actor_id").using("btree", table.actorId.asc().nullsLast().op("uuid_ops")),
	index("idx_audit_logs_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_audit_logs_entity").using("btree", table.entity.asc().nullsLast().op("uuid_ops"), table.entityId.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_import_summary_per_product_job").using("btree", sql`entity`, sql`entity_id`, sql`((diff ->> 'job_id'::text))`).where(sql`(((action)::text = 'stock.import'::text) AND ((diff ->> 'job_id'::text) IS NOT NULL))`),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [users.id],
			name: "audit_logs_actor_id_fkey"
		}).onDelete("set null"),
]);

export const categories = pgTable("categories", {
	id: uuid().primaryKey().notNull(),
	parentId: uuid("parent_id"),
	name: varchar({ length: 150 }).notNull(),
	slug: varchar({ length: 180 }).notNull(),
	description: text(),
	imageUrl: varchar("image_url", { length: 2048 }),
	isActive: boolean("is_active").default(true).notNull(),
	showInNavbar: boolean("show_in_navbar").default(false).notNull(),
	showInMegamenu: boolean("show_in_megamenu").default(false).notNull(),
	megamenuShowImages: boolean("megamenu_show_images").default(false).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	settings: jsonb().default({}).notNull(),
	deletedAt: timestamp("deleted_at", { withTimezone: true, mode: 'string' }),
	searchVector: tsvector("search_vector").generatedAlwaysAs(sql`to_tsvector('english'::regconfig, (((name)::text || ' '::text) || COALESCE(description, ''::text)))`),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_categories_navbar").using("btree", table.isActive.asc().nullsLast().op("bool_ops"), table.showInNavbar.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("bool_ops")).where(sql`(is_active AND show_in_navbar)`),
	index("idx_categories_parent_id").using("btree", table.parentId.asc().nullsLast().op("uuid_ops")),
	index("idx_categories_search_vector").using("gin", table.searchVector.asc().nullsLast().op("tsvector_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "categories_parent_id_fkey"
		}).onDelete("restrict"),
	unique("categories_slug_key").on(table.slug),
]);

export const productImages = pgTable("product_images", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	url: varchar({ length: 2048 }).notNull(),
	alt: varchar({ length: 255 }),
	sortOrder: integer("sort_order").default(0).notNull(),
	isPrimary: boolean("is_primary").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	label: varchar({ length: 60 }),
	colorValueId: uuid("color_value_id"),
}, (table) => [
	index("idx_product_images_color_value_id").using("btree", table.colorValueId.asc().nullsLast().op("uuid_ops")),
	index("idx_product_images_product_order").using("btree", table.productId.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("uuid_ops")),
	index("idx_product_images_variant_id").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_primary_per_product").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_primary`),
	foreignKey({
			columns: [table.colorValueId],
			foreignColumns: [attributeValues.id],
			name: "product_images_color_value_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_images_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "product_images_variant_id_fkey"
		}).onDelete("cascade"),
]);

export const collections = pgTable("collections", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 150 }).notNull(),
	slug: varchar({ length: 180 }).notNull(),
	season: varchar({ length: 50 }),
	visibility: varchar({ length: 20 }).default('draft').notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	tagline: varchar({ length: 150 }),
	description: text(),
	coverImageUrl: varchar("cover_image_url", { length: 2048 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_collections_scheduled").using("btree", table.publishedAt.asc().nullsLast().op("timestamptz_ops")).where(sql`((visibility)::text = 'scheduled'::text)`),
	unique("collections_slug_key").on(table.slug),
	check("collections_check", sql`((visibility)::text <> 'scheduled'::text) OR (published_at IS NOT NULL)`),
	check("collections_visibility_check", sql`(visibility)::text = ANY ((ARRAY['published'::character varying, 'draft'::character varying, 'scheduled'::character varying])::text[])`),
]);

export const stockMovements = pgTable("stock_movements", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	qtyChange: integer("qty_change").notNull(),
	reason: varchar({ length: 30 }).notNull(),
	orderId: uuid("order_id"),
	orderItemId: uuid("order_item_id"),
	qtyAfter: integer("qty_after").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_stock_movements_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_stock_movements_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`(order_id IS NOT NULL)`),
	index("idx_stock_movements_product_time").using("btree", table.productId.asc().nullsLast().op("uuid_ops"), table.createdAt.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_stock_movement_per_line_reason").using("btree", table.orderItemId.asc().nullsLast().op("text_ops"), table.reason.asc().nullsLast().op("uuid_ops")).where(sql`((reason)::text = ANY ((ARRAY['sale'::character varying, 'cancel'::character varying])::text[]))`),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "stock_movements_order_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "stock_movements_order_item_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "stock_movements_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "stock_movements_variant_id_fkey"
		}).onDelete("cascade"),
	check("stock_movements_check", sql`((reason)::text <> ALL ((ARRAY['sale'::character varying, 'cancel'::character varying])::text[])) OR (order_item_id IS NOT NULL)`),
	check("stock_movements_reason_check", sql`(reason)::text = ANY ((ARRAY['sale'::character varying, 'restock'::character varying, 'import'::character varying, 'admin_adjustment'::character varying, 'return'::character varying, 'cancel'::character varying])::text[])`),
]);

export const productDiscounts = pgTable("product_discounts", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	discountType: varchar("discount_type", { length: 10 }).notNull(),
	value: numeric({ precision: 12, scale:  2 }).notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_discounts_active_range").using("btree", table.startsAt.asc().nullsLast().op("timestamptz_ops"), table.endsAt.asc().nullsLast().op("timestamptz_ops")).where(sql`is_active`),
	index("idx_product_discounts_active").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_active`),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_discounts_product_id_fkey"
		}).onDelete("cascade"),
	check("product_discounts_check", sql`(((discount_type)::text = 'percent'::text) AND (value <= (100)::numeric)) OR ((discount_type)::text = 'fixed'::text)`),
	check("product_discounts_discount_type_check", sql`(discount_type)::text = ANY ((ARRAY['percent'::character varying, 'fixed'::character varying])::text[])`),
	check("product_discounts_value_check", sql`value >= (0)::numeric`),
]);

export const reviews = pgTable("reviews", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	userId: uuid("user_id").notNull(),
	rating: smallint().notNull(),
	title: varchar({ length: 255 }),
	body: text(),
	isApproved: boolean("is_approved").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_reviews_product_approved").using("btree", table.productId.asc().nullsLast().op("uuid_ops")).where(sql`is_approved`),
	index("idx_reviews_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_review_per_user_product").using("btree", table.productId.asc().nullsLast().op("uuid_ops"), table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "reviews_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "reviews_user_id_fkey"
		}).onDelete("cascade"),
	check("reviews_rating_check", sql`(rating >= 1) AND (rating <= 5)`),
]);

export const paymentIntents = pgTable("payment_intents", {
	id: uuid().primaryKey().notNull(),
	checkoutKey: uuid("checkout_key").notNull(),
	provider: varchar({ length: 30 }).notNull(),
	providerOrderId: varchar("provider_order_id", { length: 150 }),
	orderId: uuid("order_id"),
	amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
	currency: char({ length: 3 }).default('INR').notNull(),
	status: varchar({ length: 20 }).default('created').notNull(),
	paymentId: varchar("payment_id", { length: 150 }),
	signatureVerifiedAt: timestamp("signature_verified_at", { withTimezone: true, mode: 'string' }),
	attempts: smallint().default(0).notNull(),
	note: varchar({ length: 500 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }),
	providerPaymentId: varchar("provider_payment_id", { length: 150 }),
	payload: jsonb(),
	confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: 'string' }),
	providerInvoiceId: varchar("provider_invoice_id", { length: 150 }),
	providerInvoiceUrl: text("provider_invoice_url"),
	providerInvoiceStatus: varchar("provider_invoice_status", { length: 30 }),
	providerInvoiceExpiresAt: bigint("provider_invoice_expires_at", { mode: "number" }),
}, (table) => [
	index("idx_payment_intents_order").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`(order_id IS NOT NULL)`),
	index("idx_payment_intents_status").using("btree", table.status.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payment_intents_order_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.provider],
			foreignColumns: [integrationProviders.slug],
			name: "payment_intents_provider_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	unique("payment_intents_checkout_key_key").on(table.checkoutKey),
	unique("payment_intents_provider_order_id_key").on(table.providerOrderId),
	check("payment_intents_amount_paise_check", sql`amount_paise > 0`),
	check("payment_intents_attempts_check", sql`attempts >= 0`),
	check("payment_intents_status_check", sql`(status)::text = ANY ((ARRAY['created'::character varying, 'paid'::character varying, 'failed'::character varying, 'expired'::character varying, 'cancelled'::character varying])::text[])`),
]);

export const discountCodes = pgTable("discount_codes", {
	id: uuid().primaryKey().notNull(),
	code: varchar({ length: 50 }).notNull(),
	discountType: varchar("discount_type", { length: 10 }).notNull(),
	value: numeric({ precision: 12, scale:  2 }).notNull(),
	minOrderAmount: numeric("min_order_amount", { precision: 12, scale:  2 }),
	maxUses: integer("max_uses"),
	usesCount: integer("uses_count").default(0).notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true, mode: 'string' }),
	endsAt: timestamp("ends_at", { withTimezone: true, mode: 'string' }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_discount_codes_active").using("btree", table.isActive.asc().nullsLast().op("timestamptz_ops"), table.endsAt.asc().nullsLast().op("timestamptz_ops")).where(sql`is_active`),
	unique("discount_codes_code_key").on(table.code),
	check("discount_codes_check", sql`(((discount_type)::text = 'percent'::text) AND (value <= (100)::numeric)) OR ((discount_type)::text = 'fixed'::text)`),
	check("discount_codes_discount_type_check", sql`(discount_type)::text = ANY ((ARRAY['percent'::character varying, 'fixed'::character varying])::text[])`),
	check("discount_codes_max_uses_check", sql`max_uses > 0`),
	check("discount_codes_min_order_amount_check", sql`min_order_amount >= (0)::numeric`),
	check("discount_codes_uses_count_check", sql`uses_count >= 0`),
	check("discount_codes_value_check", sql`value >= (0)::numeric`),
]);

export const carts = pgTable("carts", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id"),
	sessionId: varchar("session_id", { length: 64 }),
	forProfileId: uuid("for_profile_id"),
	status: varchar({ length: 20 }).default('active').notNull(),
	lastActivityAt: timestamp("last_activity_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_carts_abandoned").using("btree", table.status.asc().nullsLast().op("text_ops"), table.lastActivityAt.asc().nullsLast().op("timestamptz_ops")).where(sql`((status)::text = 'active'::text)`),
	index("idx_carts_for_profile_id").using("btree", table.forProfileId.asc().nullsLast().op("uuid_ops")),
	index("idx_carts_session_id").using("btree", table.sessionId.asc().nullsLast().op("text_ops")),
	index("idx_carts_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_active_cart_per_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops")).where(sql`((user_id IS NOT NULL) AND ((status)::text = 'active'::text))`),
	foreignKey({
			columns: [table.forProfileId],
			foreignColumns: [profiles.id],
			name: "carts_for_profile_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "carts_user_id_fkey"
		}).onDelete("cascade"),
	check("carts_check", sql`(user_id IS NOT NULL) OR (session_id IS NOT NULL)`),
	check("carts_status_check", sql`(status)::text = ANY ((ARRAY['active'::character varying, 'abandoned'::character varying, 'converted'::character varying])::text[])`),
]);

export const wishlists = pgTable("wishlists", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "wishlists_user_id_fkey"
		}).onDelete("cascade"),
	unique("wishlists_user_id_key").on(table.userId),
]);

export const wishlistItems = pgTable("wishlist_items", {
	id: uuid().primaryKey().notNull(),
	wishlistId: uuid("wishlist_id").notNull(),
	productId: uuid("product_id").notNull(),
	addedAt: timestamp("added_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_wishlist_items_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_wishlist_entry_per_product").using("btree", table.wishlistId.asc().nullsLast().op("uuid_ops"), table.productId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "wishlist_items_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.wishlistId],
			foreignColumns: [wishlists.id],
			name: "wishlist_items_wishlist_id_fkey"
		}).onDelete("cascade"),
]);

export const cartItems = pgTable("cart_items", {
	id: uuid().primaryKey().notNull(),
	cartId: uuid("cart_id").notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	qty: integer().notNull(),
	unitPrice: numeric("unit_price", { precision: 12, scale:  2 }).notNull(),
	productName: varchar("product_name", { length: 255 }).notNull(),
	productSlug: varchar("product_slug", { length: 280 }),
	imageUrl: varchar("image_url", { length: 2048 }),
	variantLabel: varchar("variant_label", { length: 150 }),
	personalization: jsonb(),
	previewImageUrl: varchar("preview_image_url", { length: 2048 }),
	previewApprovedAt: timestamp("preview_approved_at", { withTimezone: true, mode: 'string' }),
	addedAt: timestamp("added_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	color: varchar({ length: 150 }),
	size: varchar({ length: 150 }),
}, (table) => [
	uniqueIndex("cart_items_cart_product_unique").using("btree", sql`cart_id`, sql`product_id`, sql`variant_id`, sql`COALESCE(personalization, '{}'::jsonb)`),
	index("idx_cart_items_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_cart_items_variant_id").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.cartId],
			foreignColumns: [carts.id],
			name: "cart_items_cart_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "cart_items_product_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "cart_items_variant_id_fkey"
		}).onDelete("restrict"),
	check("cart_items_check", sql`(personalization IS NULL) OR (preview_image_url IS NOT NULL)`),
	check("cart_items_qty_check", sql`qty > 0`),
	check("cart_items_unit_price_check", sql`unit_price >= (0)::numeric`),
]);

export const orderItems = pgTable("order_items", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	productName: varchar("product_name", { length: 255 }).notNull(),
	sku: varchar({ length: 64 }).notNull(),
	unitPrice: numeric("unit_price", { precision: 12, scale:  2 }).notNull(),
	qty: integer().notNull(),
	returnedQty: integer("returned_qty").default(0).notNull(),
	lineTotal: numeric("line_total", { precision: 12, scale:  2 }).notNull(),
	options: jsonb(),
	exchangePolicy: varchar("exchange_policy", { length: 20 }).default('defects_only').notNull(),
	personalization: jsonb(),
	previewImageUrl: varchar("preview_image_url", { length: 2048 }),
	previewApprovedAt: timestamp("preview_approved_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_order_items_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_order_items_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_order_items_variant_id").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_items_order_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "order_items_product_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "order_items_variant_id_fkey"
		}).onDelete("restrict"),
	check("order_items_check", sql`returned_qty <= qty`),
	check("order_items_check1", sql`(personalization IS NULL) OR ((preview_image_url IS NOT NULL) AND (preview_approved_at IS NOT NULL))`),
	check("order_items_exchange_policy_check", sql`(exchange_policy)::text = ANY ((ARRAY['defects_only'::character varying, 'exchangeable'::character varying, 'none'::character varying])::text[])`),
	check("order_items_line_total_check", sql`line_total >= (0)::numeric`),
	check("order_items_qty_check", sql`qty > 0`),
	check("order_items_returned_qty_check", sql`returned_qty >= 0`),
	check("order_items_unit_price_check", sql`unit_price >= (0)::numeric`),
]);

export const payments = pgTable("payments", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	provider: varchar({ length: 30 }).default('mock').notNull(),
	method: varchar({ length: 20 }).default('upi').notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	transactionId: varchar("transaction_id", { length: 100 }),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_payments_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_payments_provider").using("btree", table.provider.asc().nullsLast().op("text_ops")),
	index("idx_payments_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_captured_payment_per_order").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`((status)::text = ANY ((ARRAY['captured'::character varying, 'refunded'::character varying])::text[]))`),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payments_order_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.provider],
			foreignColumns: [integrationProviders.slug],
			name: "payments_provider_fk"
		}).onUpdate("cascade").onDelete("restrict"),
	unique("payments_transaction_id_key").on(table.transactionId),
	check("payments_amount_check", sql`amount >= (0)::numeric`),
	check("payments_method_check", sql`(method)::text = ANY ((ARRAY['upi'::character varying, 'card'::character varying, 'netbanking'::character varying, 'wallet'::character varying, 'cod'::character varying])::text[])`),
	check("payments_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'authorized'::character varying, 'captured'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])`),
]);

export const refunds = pgTable("refunds", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	paymentId: uuid("payment_id"),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	reason: varchar({ length: 255 }).notNull(),
	method: varchar({ length: 30 }).default('source').notNull(),
	payoutReference: varchar("payout_reference", { length: 100 }),
	payoutDestinationMasked: varchar("payout_destination_masked", { length: 100 }),
	idempotencyKey: varchar("idempotency_key", { length: 255 }),
	status: varchar({ length: 20 }).default('processing').notNull(),
	actor: uuid().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_refunds_actor").using("btree", table.actor.asc().nullsLast().op("uuid_ops")),
	index("idx_refunds_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_refunds_payment_id").using("btree", table.paymentId.asc().nullsLast().op("uuid_ops")),
	index("idx_refunds_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_manual_payout_per_reference").using("btree", sql`upper((payout_reference)::text)`).where(sql`(((method)::text = ANY ((ARRAY['upi'::character varying, 'bank_transfer'::character varying])::text[])) AND (payout_reference IS NOT NULL))`),
	uniqueIndex("one_open_refund").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`((status)::text = 'processing'::text)`),
	uniqueIndex("one_refund_per_idempotency_key").using("btree", table.orderId.asc().nullsLast().op("text_ops"), table.idempotencyKey.asc().nullsLast().op("text_ops")).where(sql`(idempotency_key IS NOT NULL)`),
	uniqueIndex("one_refund_per_payout_reference").using("btree", table.method.asc().nullsLast().op("text_ops"), table.payoutReference.asc().nullsLast().op("text_ops")).where(sql`(payout_reference IS NOT NULL)`),
	foreignKey({
			columns: [table.actor],
			foreignColumns: [users.id],
			name: "refunds_actor_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "refunds_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.paymentId],
			foreignColumns: [payments.id],
			name: "refunds_payment_id_fkey"
		}).onDelete("set null"),
	check("refunds_amount_check", sql`amount > (0)::numeric`),
	check("refunds_check", sql`((status)::text <> 'completed'::text) OR ((method)::text = 'source'::text) OR (payout_reference IS NOT NULL)`),
	check("refunds_method_check", sql`(method)::text = ANY ((ARRAY['source'::character varying, 'upi'::character varying, 'bank_transfer'::character varying])::text[])`),
	check("refunds_status_check", sql`(status)::text = ANY ((ARRAY['processing'::character varying, 'completed'::character varying, 'rejected'::character varying])::text[])`),
]);

export const returns = pgTable("returns", {
	id: uuid().primaryKey().notNull(),
	rmaNumber: varchar("rma_number", { length: 30 }).notNull(),
	orderId: uuid("order_id").notNull(),
	requestedByProfileId: uuid("requested_by_profile_id").notNull(),
	requestedByUserId: uuid("requested_by_user_id"),
	type: varchar({ length: 12 }).default('exchange').notNull(),
	status: varchar({ length: 20 }).default('requested').notNull(),
	resolution: varchar({ length: 20 }).default('pending').notNull(),
	priceDifference: numeric("price_difference", { precision: 12, scale:  2 }),
	customerNote: varchar("customer_note", { length: 500 }),
	evidenceMediaIds: uuid("evidence_media_ids").array().default([""]).notNull(),
	rejectionReason: varchar("rejection_reason", { length: 255 }),
	carrier: varchar({ length: 50 }),
	trackingNumber: varchar("tracking_number", { length: 100 }),
	pickupAddress: jsonb("pickup_address"),
	pickupScheduledAt: timestamp("pickup_scheduled_at", { withTimezone: true, mode: 'string' }),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }),
	decidedBy: uuid("decided_by"),
	decidedAt: timestamp("decided_at", { withTimezone: true, mode: 'string' }),
	refundId: uuid("refund_id"),
	idempotencyKey: varchar("idempotency_key", { length: 255 }),
	replacementOrderId: uuid("replacement_order_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_returns_decided_by").using("btree", table.decidedBy.asc().nullsLast().op("uuid_ops")),
	index("idx_returns_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_returns_requested_by_profile_id").using("btree", table.requestedByProfileId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.desc().nullsFirst().op("uuid_ops")),
	index("idx_returns_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_returns_tracking_number").using("btree", table.trackingNumber.asc().nullsLast().op("text_ops")).where(sql`(tracking_number IS NOT NULL)`),
	uniqueIndex("one_return_per_idempotency_key").using("btree", table.requestedByProfileId.asc().nullsLast().op("text_ops"), table.idempotencyKey.asc().nullsLast().op("uuid_ops")).where(sql`(idempotency_key IS NOT NULL)`),
	foreignKey({
			columns: [table.decidedBy],
			foreignColumns: [users.id],
			name: "returns_decided_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "returns_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.refundId],
			foreignColumns: [refunds.id],
			name: "returns_refund_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.replacementOrderId],
			foreignColumns: [orders.id],
			name: "returns_replacement_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.requestedByProfileId],
			foreignColumns: [profiles.id],
			name: "returns_requested_by_profile_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.requestedByUserId],
			foreignColumns: [users.id],
			name: "returns_requested_by_user_id_fkey"
		}).onDelete("set null"),
	unique("returns_rma_number_key").on(table.rmaNumber),
	unique("returns_refund_id_key").on(table.refundId),
	unique("returns_replacement_order_id_key").on(table.replacementOrderId),
	check("returns_check", sql`(price_difference IS NULL) OR ((type)::text = 'exchange'::text)`),
	check("returns_evidence_media_ids_check", sql`cardinality(evidence_media_ids) >= 1`),
	check("returns_resolution_check", sql`(resolution)::text = ANY ((ARRAY['pending'::character varying, 'exchange'::character varying, 'replacement'::character varying, 'refund'::character varying, 'none'::character varying])::text[])`),
	check("returns_status_check", sql`(status)::text = ANY ((ARRAY['requested'::character varying, 'approved'::character varying, 'rejected'::character varying, 'pickup_scheduled'::character varying, 'in_transit'::character varying, 'received'::character varying, 'inspected'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'disputed'::character varying])::text[])`),
	check("returns_type_check", sql`(type)::text = ANY ((ARRAY['exchange'::character varying, 'replacement'::character varying])::text[])`),
]);

export const returnStatusHistory = pgTable("return_status_history", {
	id: uuid().primaryKey().notNull(),
	returnId: uuid("return_id").notNull(),
	fromStatus: varchar("from_status", { length: 20 }),
	toStatus: varchar("to_status", { length: 20 }).notNull(),
	note: varchar({ length: 500 }),
	actor: varchar({ length: 50 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_rsh_return_id").using("btree", table.returnId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.returnId],
			foreignColumns: [returns.id],
			name: "return_status_history_return_id_fkey"
		}).onDelete("cascade"),
]);

export const returnItems = pgTable("return_items", {
	id: uuid().primaryKey().notNull(),
	returnId: uuid("return_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	requestType: varchar("request_type", { length: 12 }).notNull(),
	qty: integer().notNull(),
	reasonCode: varchar("reason_code", { length: 30 }).notNull(),
	conditionNote: varchar("condition_note", { length: 500 }),
	disposition: varchar({ length: 20 }).default('pending').notNull(),
	exchangeVariantId: uuid("exchange_variant_id"),
	refundAmount: numeric("refund_amount", { precision: 12, scale:  2 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_return_items_exchange_variant_id").using("btree", table.exchangeVariantId.asc().nullsLast().op("uuid_ops")),
	index("idx_return_items_order_item_id").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_exchange_per_order_item").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")).where(sql`((request_type)::text = 'exchange'::text)`),
	uniqueIndex("one_replacement_per_order_item").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")).where(sql`((request_type)::text = 'replacement'::text)`),
	foreignKey({
			columns: [table.exchangeVariantId],
			foreignColumns: [productVariants.id],
			name: "return_items_exchange_variant_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "return_items_order_item_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.returnId],
			foreignColumns: [returns.id],
			name: "return_items_return_id_fkey"
		}).onDelete("cascade"),
	unique("return_items_return_id_order_item_id_key").on(table.orderItemId, table.returnId),
	check("return_items_check", sql`((disposition)::text <> 'exchange'::text) OR (exchange_variant_id IS NOT NULL)`),
	check("return_items_check1", sql`((request_type)::text <> 'exchange'::text) OR ((reason_code)::text = ANY ((ARRAY['size_fit'::character varying, 'wrong_variant'::character varying])::text[]))`),
	check("return_items_disposition_check", sql`(disposition)::text = ANY ((ARRAY['pending'::character varying, 'restock'::character varying, 'scrap'::character varying, 'return_to_customer'::character varying, 'exchange'::character varying, 'replacement'::character varying])::text[])`),
	check("return_items_qty_check", sql`qty > 0`),
	check("return_items_reason_code_check", sql`(reason_code)::text = ANY ((ARRAY['size_fit'::character varying, 'wrong_variant'::character varying, 'damaged'::character varying, 'misprint'::character varying, 'wrong_item'::character varying, 'missing_item'::character varying, 'quality'::character varying, 'other'::character varying])::text[])`),
	check("return_items_refund_amount_check", sql`refund_amount >= (0)::numeric`),
	check("return_items_replacement_reason_check", sql`((request_type)::text <> 'replacement'::text) OR ((reason_code)::text = ANY ((ARRAY['damaged'::character varying, 'misprint'::character varying, 'wrong_item'::character varying, 'missing_item'::character varying, 'quality'::character varying])::text[]))`),
	check("return_items_request_type_check", sql`(request_type)::text = ANY ((ARRAY['exchange'::character varying, 'replacement'::character varying])::text[])`),
]);

export const shipments = pgTable("shipments", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	carrier: varchar({ length: 50 }),
	trackingNumber: varchar("tracking_number", { length: 100 }),
	status: varchar({ length: 20 }).default('pending').notNull(),
	pieces: smallint().default(1).notNull(),
	shippedAt: timestamp("shipped_at", { withTimezone: true, mode: 'string' }),
	estimatedDeliveryAt: date("estimated_delivery_at"),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	fulfillmentOrderId: uuid("fulfillment_order_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_shipments_fulfillment_order_id").using("btree", table.fulfillmentOrderId.asc().nullsLast().op("uuid_ops")),
	index("idx_shipments_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_shipments_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_shipments_tracking_number").using("btree", table.trackingNumber.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.fulfillmentOrderId],
			foreignColumns: [fulfillmentOrders.id],
			name: "shipments_fulfillment_order_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "shipments_order_id_fkey"
		}).onDelete("cascade"),
	check("shipments_pieces_check", sql`pieces > 0`),
	check("shipments_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'shipped'::character varying, 'in_transit'::character varying, 'out_for_delivery'::character varying, 'delivered'::character varying, 'exception'::character varying, 'returned'::character varying])::text[])`),
]);

export const shipmentEvents = pgTable("shipment_events", {
	id: uuid().primaryKey().notNull(),
	shipmentId: uuid("shipment_id").notNull(),
	status: varchar({ length: 20 }).notNull(),
	location: varchar({ length: 255 }),
	description: varchar({ length: 255 }),
	occurredAt: timestamp("occurred_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.shipmentId],
			foreignColumns: [shipments.id],
			name: "shipment_events_shipment_id_fkey"
		}).onDelete("cascade"),
	unique("shipment_events_shipment_id_occurred_at_status_key").on(table.occurredAt, table.shipmentId, table.status),
	check("shipment_events_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'shipped'::character varying, 'in_transit'::character varying, 'out_for_delivery'::character varying, 'delivered'::character varying, 'exception'::character varying, 'returned'::character varying])::text[])`),
]);

export const importJobs = pgTable("import_jobs", {
	id: uuid().primaryKey().notNull(),
	source: varchar({ length: 20 }).default('csv').notNull(),
	fileKey: varchar("file_key", { length: 500 }),
	status: varchar({ length: 20 }).default('pending').notNull(),
	totalRows: integer("total_rows").default(0).notNull(),
	successCount: integer("success_count").default(0).notNull(),
	failedCount: integer("failed_count").default(0).notNull(),
	errors: jsonb().default([]).notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_import_jobs_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_import_jobs_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_import_jobs_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "import_jobs_created_by_fkey"
		}).onDelete("set null"),
	check("import_jobs_failed_count_check", sql`failed_count >= 0`),
	check("import_jobs_source_check", sql`(source)::text = ANY ((ARRAY['csv'::character varying, 'json'::character varying, 'shopify'::character varying, 'odoo'::character varying])::text[])`),
	check("import_jobs_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'processing'::character varying, 'completed'::character varying, 'failed'::character varying, 'partial'::character varying])::text[])`),
	check("import_jobs_success_count_check", sql`success_count >= 0`),
	check("import_jobs_total_rows_check", sql`total_rows >= 0`),
]);

export const emailLogs = pgTable("email_logs", {
	id: uuid().primaryKey().notNull(),
	recipient: varchar({ length: 255 }).notNull(),
	subject: varchar({ length: 255 }),
	template: varchar({ length: 100 }),
	status: varchar({ length: 20 }).default('queued').notNull(),
	error: text(),
	dedupeKey: varchar("dedupe_key", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_email_logs_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_email_logs_recipient").using("btree", table.recipient.asc().nullsLast().op("text_ops")),
	index("idx_email_logs_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_email_per_dedupe_key").using("btree", table.dedupeKey.asc().nullsLast().op("text_ops")).where(sql`(dedupe_key IS NOT NULL)`),
	check("email_logs_status_check", sql`(status)::text = ANY ((ARRAY['queued'::character varying, 'sent'::character varying, 'failed'::character varying])::text[])`),
]);

export const notificationTemplates = pgTable("notification_templates", {
	id: uuid().primaryKey().notNull(),
	key: varchar({ length: 100 }).notNull(),
	subject: varchar({ length: 255 }).notNull(),
	body: text().notNull(),
	variables: jsonb().default([]).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("notification_templates_key_key").on(table.key),
]);

export const idempotencyKeys = pgTable("idempotency_keys", {
	id: uuid().primaryKey().notNull(),
	scope: varchar({ length: 60 }).notNull(),
	actorRef: varchar("actor_ref", { length: 80 }).notNull(),
	key: varchar({ length: 255 }).notNull(),
	userId: uuid("user_id"),
	requestHash: char("request_hash", { length: 64 }).notNull(),
	status: varchar({ length: 20 }).default('in_progress').notNull(),
	responseCode: smallint("response_code"),
	responseBody: jsonb("response_body"),
	resourceTable: varchar("resource_table", { length: 63 }),
	resourceId: uuid("resource_id"),
	lockedUntil: timestamp("locked_until", { withTimezone: true, mode: 'string' }),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("idx_idempotency_keys_expires_at").using("btree", table.expiresAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_idempotency_keys_status").using("btree", table.status.asc().nullsLast().op("text_ops")).where(sql`((status)::text = 'in_progress'::text)`),
	index("idx_idempotency_keys_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "idempotency_keys_user_id_fkey"
		}).onDelete("set null"),
	unique("idempotency_keys_scope_actor_ref_key_key").on(table.actorRef, table.key, table.scope),
	check("idempotency_keys_status_check", sql`(status)::text = ANY ((ARRAY['in_progress'::character varying, 'completed'::character varying, 'failed'::character varying])::text[])`),
]);

export const webhookEvents = pgTable("webhook_events", {
	id: uuid().primaryKey().notNull(),
	provider: varchar({ length: 30 }).notNull(),
	providerEventId: varchar("provider_event_id", { length: 150 }).notNull(),
	eventType: varchar("event_type", { length: 100 }).notNull(),
	signatureVerified: boolean("signature_verified").default(false).notNull(),
	payload: jsonb().notNull(),
	status: varchar({ length: 20 }).default('received').notNull(),
	attempts: smallint().default(0).notNull(),
	error: text(),
	receivedAt: timestamp("received_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	processedAt: timestamp("processed_at", { withTimezone: true, mode: 'string' }),
	businessRef: varchar("business_ref", { length: 150 }),
	amountPaise: bigint("amount_paise", { mode: "number" }),
	currency: char({ length: 3 }),
	nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true, mode: 'string' }),
	rawPayload: jsonb("raw_payload"),
}, (table) => [
	index("idx_webhook_events_retry").using("btree", table.status.asc().nullsLast().op("timestamptz_ops"), table.nextAttemptAt.asc().nullsLast().op("text_ops")).where(sql`((status)::text = 'failed'::text)`),
	index("idx_webhook_events_status").using("btree", table.status.asc().nullsLast().op("text_ops"), table.receivedAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_webhook_events_type").using("btree", table.provider.asc().nullsLast().op("text_ops"), table.eventType.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.provider],
			foreignColumns: [integrationProviders.slug],
			name: "webhook_events_provider_fk"
		}).onUpdate("cascade").onDelete("restrict"),
	unique("webhook_events_provider_provider_event_id_key").on(table.provider, table.providerEventId),
	check("webhook_events_attempts_check", sql`attempts >= 0`),
	check("webhook_events_status_check", sql`(status)::text = ANY ((ARRAY['received'::character varying, 'processed'::character varying, 'ignored'::character varying, 'failed'::character varying])::text[])`),
]);

export const media = pgTable("media", {
	id: uuid().primaryKey().notNull(),
	url: varchar({ length: 2048 }).notNull(),
	filename: varchar({ length: 255 }),
	sizeBytes: bigint("size_bytes", { mode: "number" }),
	alt: varchar({ length: 255 }),
	width: integer(),
	height: integer(),
	mimeType: varchar("mime_type", { length: 100 }),
	usage: varchar({ length: 20 }).notNull(),
	uploadedBy: uuid("uploaded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_media_uploaded_by").using("btree", table.uploadedBy.asc().nullsLast().op("uuid_ops")),
	index("idx_media_usage").using("btree", table.usage.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [users.id],
			name: "media_uploaded_by_fkey"
		}).onDelete("set null"),
	unique("media_url_key").on(table.url),
	check("media_height_check", sql`height > 0`),
	check("media_size_bytes_check", sql`size_bytes > 0`),
	check("media_usage_check", sql`(usage)::text = ANY ((ARRAY['product'::character varying, 'section'::character varying, 'blog'::character varying, 'design'::character varying])::text[])`),
	check("media_width_check", sql`width > 0`),
]);

export const blogAuthors = pgTable("blog_authors", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id"),
	name: varchar({ length: 150 }).notNull(),
	slug: varchar({ length: 180 }).notNull(),
	roleTitle: varchar("role_title", { length: 150 }),
	bio: text(),
	avatarMediaId: uuid("avatar_media_id"),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_blog_authors_avatar_media_id").using("btree", table.avatarMediaId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.avatarMediaId],
			foreignColumns: [media.id],
			name: "blog_authors_avatar_media_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "blog_authors_user_id_fkey"
		}).onDelete("set null"),
	unique("blog_authors_user_id_key").on(table.userId),
	unique("blog_authors_slug_key").on(table.slug),
	check("blog_authors_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text`),
]);

export const blogCategories = pgTable("blog_categories", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 150 }).notNull(),
	slug: varchar({ length: 180 }).notNull(),
	description: text(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_blog_categories_active_sort").using("btree", table.isActive.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("bool_ops")),
	uniqueIndex("uq_blog_categories_name_lower").using("btree", sql`lower((name)::text)`),
	unique("blog_categories_slug_key").on(table.slug),
	check("blog_categories_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text`),
]);

export const blogs = pgTable("blogs", {
	id: uuid().primaryKey().notNull(),
	slug: varchar({ length: 180 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	subtitle: varchar({ length: 255 }),
	excerpt: varchar({ length: 500 }),
	categoryId: uuid("category_id"),
	authorId: uuid("author_id").notNull(),
	coverMediaId: uuid("cover_media_id"),
	ogMediaId: uuid("og_media_id"),
	content: jsonb().default([]).notNull(),
	contentSchemaVersion: smallint("content_schema_version").default(1).notNull(),
	contentText: text("content_text").default('').notNull(),
	readingTimeMinutes: smallint("reading_time_minutes").default(0).notNull(),
	status: varchar({ length: 20 }).default('draft').notNull(),
	isFeatured: boolean("is_featured").default(false).notNull(),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }),
	seoTitle: varchar("seo_title", { length: 255 }),
	seoDescription: varchar("seo_description", { length: 320 }),
	canonicalUrl: varchar("canonical_url", { length: 2048 }),
	noindex: boolean().default(false).notNull(),
	version: integer().default(1).notNull(),
	createdBy: uuid("created_by"),
	updatedBy: uuid("updated_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	searchVector: tsvector("search_vector").generatedAlwaysAs(sql`(((setweight(to_tsvector('english'::regconfig, (COALESCE(title, ''::character varying))::text), 'A'::"char") || setweight(to_tsvector('english'::regconfig, (COALESCE(subtitle, ''::character varying))::text), 'B'::"char")) || setweight(to_tsvector('english'::regconfig, (COALESCE(excerpt, ''::character varying))::text), 'B'::"char")) || setweight(to_tsvector('english'::regconfig, COALESCE(content_text, ''::text)), 'C'::"char"))`),
}, (table) => [
	index("idx_blogs_admin_status_updated").using("btree", table.status.asc().nullsLast().op("text_ops"), table.updatedAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_blogs_author_id").using("btree", table.authorId.asc().nullsLast().op("uuid_ops")),
	index("idx_blogs_category_id").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops")),
	index("idx_blogs_cover_media_id").using("btree", table.coverMediaId.asc().nullsLast().op("uuid_ops")),
	index("idx_blogs_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_blogs_og_media_id").using("btree", table.ogMediaId.asc().nullsLast().op("uuid_ops")),
	index("idx_blogs_public_author").using("btree", table.authorId.asc().nullsLast().op("timestamptz_ops"), table.publishedAt.desc().nullsFirst().op("timestamptz_ops"), table.id.desc().nullsFirst().op("uuid_ops")).where(sql`((status)::text = 'published'::text)`),
	index("idx_blogs_public_category").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops"), table.publishedAt.desc().nullsFirst().op("uuid_ops"), table.id.desc().nullsFirst().op("uuid_ops")).where(sql`((status)::text = 'published'::text)`),
	index("idx_blogs_public_feed").using("btree", table.publishedAt.desc().nullsFirst().op("uuid_ops"), table.id.desc().nullsFirst().op("uuid_ops")).where(sql`((status)::text = 'published'::text)`),
	index("idx_blogs_scheduled").using("btree", table.publishedAt.asc().nullsLast().op("timestamptz_ops")).where(sql`((status)::text = 'scheduled'::text)`),
	index("idx_blogs_search").using("gin", table.searchVector.asc().nullsLast().op("tsvector_ops")),
	index("idx_blogs_updated_by").using("btree", table.updatedBy.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [blogAuthors.id],
			name: "blogs_author_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [blogCategories.id],
			name: "blogs_category_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.coverMediaId],
			foreignColumns: [media.id],
			name: "blogs_cover_media_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "blogs_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.ogMediaId],
			foreignColumns: [media.id],
			name: "blogs_og_media_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.updatedBy],
			foreignColumns: [users.id],
			name: "blogs_updated_by_fkey"
		}).onDelete("set null"),
	unique("blogs_slug_key").on(table.slug),
	check("blogs_check", sql`((status)::text <> ALL ((ARRAY['scheduled'::character varying, 'published'::character varying])::text[])) OR (published_at IS NOT NULL)`),
	check("blogs_content_check", sql`jsonb_typeof(content) = 'array'::text`),
	check("blogs_content_schema_version_check", sql`content_schema_version > 0`),
	check("blogs_reading_time_minutes_check", sql`reading_time_minutes >= 0`),
	check("blogs_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text`),
	check("blogs_status_check", sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'scheduled'::character varying, 'published'::character varying, 'archived'::character varying])::text[])`),
	check("blogs_version_check", sql`version > 0`),
]);

export const blogTags = pgTable("blog_tags", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 80 }).notNull(),
	slug: varchar({ length: 100 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("uq_blog_tags_name_lower").using("btree", sql`lower((name)::text)`),
	unique("blog_tags_slug_key").on(table.slug),
	check("blog_tags_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text`),
]);

export const blogRevisions = pgTable("blog_revisions", {
	id: uuid().primaryKey().notNull(),
	blogId: uuid("blog_id").notNull(),
	revisionNo: integer("revision_no").notNull(),
	title: varchar({ length: 255 }).notNull(),
	snapshot: jsonb().notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_blog_revisions_blog_created").using("btree", table.blogId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_blog_revisions_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.blogId],
			foreignColumns: [blogs.id],
			name: "blog_revisions_blog_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "blog_revisions_created_by_fkey"
		}).onDelete("set null"),
	unique("blog_revisions_blog_id_revision_no_key").on(table.blogId, table.revisionNo),
	check("blog_revisions_revision_no_check", sql`revision_no > 0`),
	check("blog_revisions_snapshot_check", sql`jsonb_typeof(snapshot) = 'object'::text`),
]);

export const blogSlugHistory = pgTable("blog_slug_history", {
	slug: varchar({ length: 180 }).primaryKey().notNull(),
	blogId: uuid("blog_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_blog_slug_history_blog_id").using("btree", table.blogId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.blogId],
			foreignColumns: [blogs.id],
			name: "blog_slug_history_blog_id_fkey"
		}).onDelete("cascade"),
	check("blog_slug_history_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text`),
]);

export const designAssets = pgTable("design_assets", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 255 }).notNull(),
	category: varchar({ length: 20 }).notNull(),
	designer: varchar({ length: 150 }),
	placement: varchar({ length: 100 }),
	dimensions: varchar({ length: 50 }),
	fileFormat: varchar("file_format", { length: 30 }),
	fileSizeBytes: bigint("file_size_bytes", { mode: "number" }),
	status: varchar({ length: 20 }).default('in_review').notNull(),
	mediaId: uuid("media_id"),
	notes: text(),
	uploadedBy: uuid("uploaded_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_design_assets_category").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("idx_design_assets_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_design_assets_uploaded_by").using("btree", table.uploadedBy.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_design_per_media").using("btree", table.mediaId.asc().nullsLast().op("uuid_ops")).where(sql`(media_id IS NOT NULL)`),
	foreignKey({
			columns: [table.mediaId],
			foreignColumns: [media.id],
			name: "design_assets_media_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.uploadedBy],
			foreignColumns: [users.id],
			name: "design_assets_uploaded_by_fkey"
		}).onDelete("set null"),
	check("design_assets_category_check", sql`(category)::text = ANY ((ARRAY['print_artwork'::character varying, 'embroidery'::character varying, 'typography'::character varying, 'label_spec'::character varying])::text[])`),
	check("design_assets_file_size_bytes_check", sql`(file_size_bytes > 0) AND (file_size_bytes <= 26214400)`),
	check("design_assets_status_check", sql`(status)::text = ANY ((ARRAY['approved'::character varying, 'in_review'::character varying, 'archived'::character varying])::text[])`),
]);

export const cmsSections = pgTable("cms_sections", {
	id: uuid().primaryKey().notNull(),
	key: varchar({ length: 150 }).notNull(),
	pageKey: varchar("page_key", { length: 100 }).notNull(),
	type: varchar({ length: 50 }).notNull(),
	title: varchar({ length: 255 }),
	content: jsonb().default({}).notNull(),
	settings: jsonb().default({}).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_cms_sections_page_order").using("btree", table.pageKey.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("int4_ops")).where(sql`is_active`),
	unique("cms_sections_key_key").on(table.key),
	check("cms_sections_type_check", sql`(type)::text = ANY ((ARRAY['hero'::character varying, 'banner'::character varying, 'featured_products'::character varying, 'blog_teaser'::character varying, 'brands'::character varying, 'testimonial'::character varying])::text[])`),
]);

export const cmsSettings = pgTable("cms_settings", {
	id: uuid().primaryKey().notNull(),
	scope: varchar({ length: 50 }).notNull(),
	theme: jsonb().default({}).notNull(),
	version: integer().default(1).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("cms_settings_scope_key").on(table.scope),
	check("cms_settings_version_check", sql`version > 0`),
]);

export const navigationSettings = pgTable("navigation_settings", {
	id: uuid().primaryKey().notNull(),
	scope: varchar({ length: 20 }).default('global').notNull(),
	navbar: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("navigation_settings_scope_key").on(table.scope),
]);

export const pages = pgTable("pages", {
	id: uuid().primaryKey().notNull(),
	slug: varchar({ length: 180 }).notNull(),
	title: varchar({ length: 255 }).notNull(),
	blocks: jsonb().default([]).notNull(),
	seo: jsonb(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("pages_slug_key").on(table.slug),
	check("pages_blocks_check", sql`jsonb_typeof(blocks) = 'array'::text`),
]);

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
	id: uuid().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	userId: uuid("user_id"),
	status: varchar({ length: 20 }).default('pending').notNull(),
	source: varchar({ length: 20 }).default('footer').notNull(),
	confirmTokenHash: varchar("confirm_token_hash", { length: 64 }),
	confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: 'string' }),
	unsubscribedAt: timestamp("unsubscribed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_newsletter_subscribers_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	index("idx_newsletter_subscribers_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")).where(sql`(user_id IS NOT NULL)`),
	uniqueIndex("one_subscriber_per_email").using("btree", sql`lower((email)::text)`),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "newsletter_subscribers_user_id_fkey"
		}).onDelete("set null"),
	unique("newsletter_subscribers_confirm_token_hash_key").on(table.confirmTokenHash),
	check("newsletter_subscribers_check", sql`((status)::text <> 'subscribed'::text) OR (confirmed_at IS NOT NULL)`),
	check("newsletter_subscribers_source_check", sql`(source)::text = ANY ((ARRAY['footer'::character varying, 'checkout'::character varying, 'account'::character varying, 'admin'::character varying, 'import'::character varying])::text[])`),
	check("newsletter_subscribers_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'subscribed'::character varying, 'unsubscribed'::character varying, 'bounced'::character varying])::text[])`),
]);

export const storeSettings = pgTable("store_settings", {
	key: varchar({ length: 150 }).primaryKey().notNull(),
	value: jsonb().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedBy: uuid("updated_by"),
}, (table) => [
	index("idx_store_settings_updated_by").using("btree", table.updatedBy.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.updatedBy],
			foreignColumns: [users.id],
			name: "store_settings_updated_by_fkey"
		}).onDelete("set null"),
]);

export const faqs = pgTable("faqs", {
	id: uuid().primaryKey().notNull(),
	scope: varchar({ length: 10 }).default('general').notNull(),
	productId: uuid("product_id"),
	categoryId: uuid("category_id"),
	groupLabel: varchar("group_label", { length: 100 }),
	question: varchar({ length: 500 }).notNull(),
	answer: text().notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isPublished: boolean("is_published").default(false).notNull(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_faqs_category_id").using("btree", table.categoryId.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("uuid_ops")).where(sql`(category_id IS NOT NULL)`),
	index("idx_faqs_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_faqs_general").using("btree", table.groupLabel.asc().nullsLast().op("text_ops"), table.sortOrder.asc().nullsLast().op("text_ops")).where(sql`(((scope)::text = 'general'::text) AND is_published)`),
	index("idx_faqs_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops"), table.sortOrder.asc().nullsLast().op("int4_ops")).where(sql`(product_id IS NOT NULL)`),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "faqs_category_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "faqs_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "faqs_product_id_fkey"
		}).onDelete("cascade"),
	check("faqs_check", sql`(((scope)::text = 'general'::text) AND (product_id IS NULL) AND (category_id IS NULL)) OR (((scope)::text = 'product'::text) AND (product_id IS NOT NULL) AND (category_id IS NULL)) OR (((scope)::text = 'category'::text) AND (category_id IS NOT NULL) AND (product_id IS NULL))`),
	check("faqs_scope_check", sql`(scope)::text = ANY ((ARRAY['general'::character varying, 'product'::character varying, 'category'::character varying])::text[])`),
]);

export const giftCards = pgTable("gift_cards", {
	id: uuid().primaryKey().notNull(),
	codeHash: varchar("code_hash", { length: 64 }).notNull(),
	codeLast4: char("code_last4", { length: 4 }).notNull(),
	initialValue: numeric("initial_value", { precision: 12, scale:  2 }).notNull(),
	balance: numeric({ precision: 12, scale:  2 }).notNull(),
	currency: char({ length: 3 }).default('INR').notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	recipientName: varchar("recipient_name", { length: 150 }),
	recipientEmail: varchar("recipient_email", { length: 255 }),
	message: varchar({ length: 500 }),
	purchasedOrderItemId: uuid("purchased_order_item_id"),
	purchasedUnitNo: smallint("purchased_unit_no"),
	issuedBy: uuid("issued_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_gift_cards_issued_by").using("btree", table.issuedBy.asc().nullsLast().op("uuid_ops")),
	index("idx_gift_cards_recipient_email").using("btree", sql`lower((recipient_email)::text)`).where(sql`(recipient_email IS NOT NULL)`),
	index("idx_gift_cards_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.issuedBy],
			foreignColumns: [users.id],
			name: "gift_cards_issued_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.purchasedOrderItemId],
			foreignColumns: [orderItems.id],
			name: "gift_cards_purchased_order_item_id_fkey"
		}).onDelete("restrict"),
	unique("gift_cards_code_hash_key").on(table.codeHash),
	unique("gift_cards_purchased_order_item_id_purchased_unit_no_key").on(table.purchasedOrderItemId, table.purchasedUnitNo),
	check("gift_cards_balance_check", sql`balance >= (0)::numeric`),
	check("gift_cards_check", sql`balance <= initial_value`),
	check("gift_cards_check1", sql`(purchased_order_item_id IS NULL) = (purchased_unit_no IS NULL)`),
	check("gift_cards_initial_value_check", sql`initial_value > (0)::numeric`),
	check("gift_cards_purchased_unit_no_check", sql`purchased_unit_no >= 1`),
	check("gift_cards_status_check", sql`(status)::text = ANY ((ARRAY['active'::character varying, 'disabled'::character varying, 'expired'::character varying, 'depleted'::character varying])::text[])`),
]);

export const stockAlertSubscriptions = pgTable("stock_alert_subscriptions", {
	id: uuid().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	variantId: uuid("variant_id"),
	userId: uuid("user_id"),
	email: varchar({ length: 255 }).notNull(),
	status: varchar({ length: 20 }).default('waiting').notNull(),
	notifiedAt: timestamp("notified_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_stock_alerts_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")).where(sql`(user_id IS NOT NULL)`),
	index("idx_stock_alerts_variant_id").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	index("idx_stock_alerts_waiting").using("btree", table.productId.asc().nullsLast().op("uuid_ops"), table.variantId.asc().nullsLast().op("uuid_ops")).where(sql`((status)::text = 'waiting'::text)`),
	uniqueIndex("one_waiting_stock_alert").using("btree", sql`lower((email)::text)`, sql`product_id`, sql`COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uu`).where(sql`((status)::text = 'waiting'::text)`),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "stock_alert_subscriptions_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "stock_alert_subscriptions_user_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "stock_alert_subscriptions_variant_id_fkey"
		}).onDelete("cascade"),
	check("stock_alert_subscriptions_check", sql`((status)::text <> 'notified'::text) OR (notified_at IS NOT NULL)`),
	check("stock_alert_subscriptions_status_check", sql`(status)::text = ANY ((ARRAY['waiting'::character varying, 'notified'::character varying, 'cancelled'::character varying])::text[])`),
]);

export const integrationProviders = pgTable("integration_providers", {
	id: uuid().primaryKey().notNull(),
	slug: varchar({ length: 30 }).notNull(),
	name: varchar({ length: 100 }).notNull(),
	category: varchar({ length: 20 }).notNull(),
	environment: varchar({ length: 10 }).default('sandbox').notNull(),
	isActive: boolean("is_active").default(false).notNull(),
	capabilities: jsonb().default({}).notNull(),
	settings: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_integration_providers_category").using("btree", table.category.asc().nullsLast().op("text_ops"), table.isActive.asc().nullsLast().op("text_ops")),
	unique("integration_providers_slug_key").on(table.slug),
	check("integration_providers_category_check", sql`(category)::text = ANY ((ARRAY['payment'::character varying, 'invoice'::character varying, 'fulfillment'::character varying, 'shipping'::character varying, 'email'::character varying, 'sms'::character varying, 'other'::character varying])::text[])`),
	check("integration_providers_environment_check", sql`(environment)::text = ANY ((ARRAY['sandbox'::character varying, 'live'::character varying])::text[])`),
]);

export const providerProductMappings = pgTable("provider_product_mappings", {
	id: uuid().primaryKey().notNull(),
	providerId: uuid("provider_id").notNull(),
	variantId: uuid("variant_id").notNull(),
	providerSku: varchar("provider_sku", { length: 100 }).notNull(),
	providerPayload: jsonb("provider_payload").default({}).notNull(),
	unitCost: numeric("unit_cost", { precision: 12, scale:  2 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_ppm_provider_sku").using("btree", table.providerId.asc().nullsLast().op("text_ops"), table.providerSku.asc().nullsLast().op("uuid_ops")),
	index("idx_ppm_variant_id").using("btree", table.variantId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [integrationProviders.id],
			name: "provider_product_mappings_provider_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.variantId],
			foreignColumns: [productVariants.id],
			name: "provider_product_mappings_variant_id_fkey"
		}).onDelete("cascade"),
	unique("provider_product_mappings_provider_id_variant_id_key").on(table.providerId, table.variantId),
	check("provider_product_mappings_unit_cost_check", sql`unit_cost >= (0)::numeric`),
]);

export const providerCodRemittances = pgTable("provider_cod_remittances", {
	id: uuid().primaryKey().notNull(),
	providerId: uuid("provider_id").notNull(),
	transferRef: varchar("transfer_ref", { length: 100 }).notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	fees: numeric({ precision: 12, scale:  2 }).default('0').notNull(),
	remittedTo: varchar("remitted_to", { length: 10 }).notNull(),
	remittedAt: timestamp("remitted_at", { withTimezone: true, mode: 'string' }).notNull(),
	rawPayload: jsonb("raw_payload").default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_cod_remittances_remitted_at").using("btree", table.remittedAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [integrationProviders.id],
			name: "provider_cod_remittances_provider_id_fkey"
		}).onDelete("restrict"),
	unique("provider_cod_remittances_provider_id_transfer_ref_key").on(table.providerId, table.transferRef),
	check("provider_cod_remittances_amount_check", sql`amount >= (0)::numeric`),
	check("provider_cod_remittances_fees_check", sql`fees >= (0)::numeric`),
	check("provider_cod_remittances_remitted_to_check", sql`(remitted_to)::text = ANY ((ARRAY['wallet'::character varying, 'bank'::character varying])::text[])`),
]);

export const fulfillmentOrders = pgTable("fulfillment_orders", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	providerId: uuid("provider_id").notNull(),
	externalRef: varchar("external_ref", { length: 60 }).notNull(),
	providerOrderId: varchar("provider_order_id", { length: 100 }),
	reason: varchar({ length: 12 }).default('initial').notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	providerStatus: varchar("provider_status", { length: 50 }),
	gateway: varchar({ length: 10 }).notNull(),
	codAmount: numeric("cod_amount", { precision: 12, scale:  2 }),
	providerCost: numeric("provider_cost", { precision: 12, scale:  2 }),
	courier: varchar({ length: 100 }),
	awb: varchar({ length: 100 }),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }),
	deliveredAt: timestamp("delivered_at", { withTimezone: true, mode: 'string' }),
	rtoStorageUntil: date("rto_storage_until"),
	codRemittanceId: uuid("cod_remittance_id"),
	submitAttempts: smallint("submit_attempts").default(0).notNull(),
	lastError: text("last_error"),
	rawPayload: jsonb("raw_payload").default({}).notNull(),
	syncedAt: timestamp("synced_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_fulfillment_orders_awb").using("btree", table.awb.asc().nullsLast().op("text_ops")).where(sql`(awb IS NOT NULL)`),
	index("idx_fulfillment_orders_cod_remittance").using("btree", table.codRemittanceId.asc().nullsLast().op("uuid_ops")).where(sql`(cod_remittance_id IS NOT NULL)`),
	index("idx_fulfillment_orders_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_fulfillment_orders_sync").using("btree", table.status.asc().nullsLast().op("text_ops"), table.syncedAt.asc().nullsLast().op("timestamptz_ops")).where(sql`((status)::text <> ALL ((ARRAY['delivered'::character varying, 'cancelled'::character varying, 'returned'::character varying, 'failed'::character varying])::text[]))`),
	uniqueIndex("one_initial_submission_per_provider").using("btree", table.orderId.asc().nullsLast().op("uuid_ops"), table.providerId.asc().nullsLast().op("uuid_ops")).where(sql`((reason)::text = 'initial'::text)`),
	uniqueIndex("one_provider_order_id").using("btree", table.providerId.asc().nullsLast().op("uuid_ops"), table.providerOrderId.asc().nullsLast().op("uuid_ops")).where(sql`(provider_order_id IS NOT NULL)`),
	foreignKey({
			columns: [table.codRemittanceId],
			foreignColumns: [providerCodRemittances.id],
			name: "fulfillment_orders_cod_remittance_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "fulfillment_orders_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [integrationProviders.id],
			name: "fulfillment_orders_provider_id_fkey"
		}).onDelete("restrict"),
	unique("fulfillment_orders_provider_id_external_ref_key").on(table.externalRef, table.providerId),
	check("fulfillment_orders_check", sql`((gateway)::text = 'cod'::text) OR (cod_amount IS NULL)`),
	check("fulfillment_orders_cod_amount_check", sql`cod_amount >= (0)::numeric`),
	check("fulfillment_orders_gateway_check", sql`(gateway)::text = ANY ((ARRAY['prepaid'::character varying, 'cod'::character varying])::text[])`),
	check("fulfillment_orders_provider_cost_check", sql`provider_cost >= (0)::numeric`),
	check("fulfillment_orders_reason_check", sql`(reason)::text = ANY ((ARRAY['initial'::character varying, 'reship'::character varying])::text[])`),
	check("fulfillment_orders_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'submitted'::character varying, 'on_hold'::character varying, 'in_production'::character varying, 'shipped'::character varying, 'delivery_exception'::character varying, 'delivered'::character varying, 'rto_initiated'::character varying, 'returned'::character varying, 'cancelled'::character varying, 'failed'::character varying])::text[])`),
	check("fulfillment_orders_submit_attempts_check", sql`submit_attempts >= 0`),
]);

export const fulfillmentOrderItems = pgTable("fulfillment_order_items", {
	id: uuid().primaryKey().notNull(),
	fulfillmentOrderId: uuid("fulfillment_order_id").notNull(),
	orderItemId: uuid("order_item_id").notNull(),
	qty: integer().notNull(),
	providerSku: varchar("provider_sku", { length: 100 }).notNull(),
	providerPayload: jsonb("provider_payload").default({}).notNull(),
}, (table) => [
	index("idx_foi_order_item_id").using("btree", table.orderItemId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.fulfillmentOrderId],
			foreignColumns: [fulfillmentOrders.id],
			name: "fulfillment_order_items_fulfillment_order_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.orderItemId],
			foreignColumns: [orderItems.id],
			name: "fulfillment_order_items_order_item_id_fkey"
		}).onDelete("restrict"),
	unique("fulfillment_order_items_fulfillment_order_id_order_item_id_key").on(table.fulfillmentOrderId, table.orderItemId),
	check("fulfillment_order_items_qty_check", sql`qty > 0`),
]);

export const providerWalletLedger = pgTable("provider_wallet_ledger", {
	id: uuid().primaryKey().notNull(),
	providerId: uuid("provider_id").notNull(),
	kind: varchar({ length: 20 }).notNull(),
	direction: varchar({ length: 6 }).notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	balanceAfter: numeric("balance_after", { precision: 12, scale:  2 }),
	fulfillmentOrderId: uuid("fulfillment_order_id"),
	codRemittanceId: uuid("cod_remittance_id"),
	externalRef: varchar("external_ref", { length: 100 }),
	note: varchar({ length: 255 }),
	actor: varchar({ length: 50 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_pwl_cod_remittance_id").using("btree", table.codRemittanceId.asc().nullsLast().op("uuid_ops")).where(sql`(cod_remittance_id IS NOT NULL)`),
	index("idx_pwl_fulfillment_order_id").using("btree", table.fulfillmentOrderId.asc().nullsLast().op("uuid_ops")).where(sql`(fulfillment_order_id IS NOT NULL)`),
	index("idx_pwl_provider_time").using("btree", table.providerId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	uniqueIndex("one_wallet_entry_per_external_ref").using("btree", table.providerId.asc().nullsLast().op("text_ops"), table.externalRef.asc().nullsLast().op("text_ops")).where(sql`(external_ref IS NOT NULL)`),
	uniqueIndex("one_wallet_entry_per_fulfillment_kind").using("btree", table.fulfillmentOrderId.asc().nullsLast().op("text_ops"), table.kind.asc().nullsLast().op("uuid_ops")).where(sql`((fulfillment_order_id IS NOT NULL) AND ((kind)::text = ANY ((ARRAY['order_debit'::character varying, 'cancel_credit'::character varying])::text[])))`),
	foreignKey({
			columns: [table.codRemittanceId],
			foreignColumns: [providerCodRemittances.id],
			name: "provider_wallet_ledger_cod_remittance_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.fulfillmentOrderId],
			foreignColumns: [fulfillmentOrders.id],
			name: "provider_wallet_ledger_fulfillment_order_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.providerId],
			foreignColumns: [integrationProviders.id],
			name: "provider_wallet_ledger_provider_id_fkey"
		}).onDelete("restrict"),
	check("provider_wallet_ledger_amount_check", sql`amount > (0)::numeric`),
	check("provider_wallet_ledger_direction_check", sql`(direction)::text = ANY ((ARRAY['debit'::character varying, 'credit'::character varying])::text[])`),
	check("provider_wallet_ledger_kind_check", sql`(kind)::text = ANY ((ARRAY['recharge'::character varying, 'order_debit'::character varying, 'cancel_credit'::character varying, 'claim_credit'::character varying, 'cod_remittance'::character varying, 'withdrawal'::character varying, 'adjustment'::character varying])::text[])`),
]);

export const attributeDefinitions = pgTable("attribute_definitions", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	slug: varchar({ length: 100 }).notNull(),
	displayType: varchar("display_type", { length: 20 }).default('pill').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	showOnPdp: boolean("show_on_pdp").default(true).notNull(),
	showOnCheckout: boolean("show_on_checkout").default(false).notNull(),
	showOnAdmin: boolean("show_on_admin").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("attribute_definitions_name_key").on(table.name),
	unique("attribute_definitions_slug_key").on(table.slug),
	check("attribute_definitions_check", sql`show_on_pdp OR show_on_checkout OR show_on_admin`),
	check("attribute_definitions_display_type_check", sql`(display_type)::text = ANY ((ARRAY['pill'::character varying, 'swatch'::character varying, 'radio'::character varying])::text[])`),
	check("attribute_definitions_slug_check", sql`(slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text`),
]);

export const attributeValues = pgTable("attribute_values", {
	id: uuid().primaryKey().notNull(),
	definitionId: uuid("definition_id").notNull(),
	value: varchar({ length: 150 }).notNull(),
	swatchHex: varchar("swatch_hex", { length: 7 }),
	position: integer().default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.definitionId],
			foreignColumns: [attributeDefinitions.id],
			name: "attribute_values_definition_id_fkey"
		}).onDelete("cascade"),
	unique("attribute_values_definition_id_value_key").on(table.definitionId, table.value),
	unique("attribute_values_definition_id_id_key").on(table.definitionId, table.id),
	check("attribute_values_swatch_hex_check", sql`(swatch_hex)::text ~ '^#[0-9A-Fa-f]{6}$'::text`),
]);

export const households = pgTable("households", {
	id: uuid().primaryKey().notNull(),
	name: varchar({ length: 100 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
});

export const fulfillmentClaims = pgTable("fulfillment_claims", {
	id: uuid().primaryKey().notNull(),
	fulfillmentOrderId: uuid("fulfillment_order_id").notNull(),
	returnId: uuid("return_id"),
	type: varchar({ length: 20 }).notNull(),
	status: varchar({ length: 20 }).default('draft').notNull(),
	resolution: varchar({ length: 20 }),
	claimDeadline: timestamp("claim_deadline", { withTimezone: true, mode: 'string' }),
	evidenceMediaIds: uuid("evidence_media_ids").array().default([""]).notNull(),
	providerTicketRef: varchar("provider_ticket_ref", { length: 100 }),
	customerNote: varchar("customer_note", { length: 1000 }),
	staffNote: varchar("staff_note", { length: 1000 }),
	submittedAt: timestamp("submitted_at", { withTimezone: true, mode: 'string' }),
	resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: 'string' }),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	hasUnboxingVideo: boolean("has_unboxing_video").default(false).notNull(),
}, (table) => [
	index("idx_claims_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_claims_fulfillment_order_id").using("btree", table.fulfillmentOrderId.asc().nullsLast().op("uuid_ops")),
	index("idx_claims_open").using("btree", table.status.asc().nullsLast().op("text_ops"), table.claimDeadline.asc().nullsLast().op("timestamptz_ops")).where(sql`((status)::text = ANY ((ARRAY['draft'::character varying, 'submitted'::character varying])::text[]))`),
	index("idx_claims_return_id").using("btree", table.returnId.asc().nullsLast().op("uuid_ops")).where(sql`(return_id IS NOT NULL)`),
	uniqueIndex("one_open_claim_per_type").using("btree", table.fulfillmentOrderId.asc().nullsLast().op("text_ops"), table.type.asc().nullsLast().op("text_ops")).where(sql`((status)::text = ANY ((ARRAY['draft'::character varying, 'submitted'::character varying])::text[]))`),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "fulfillment_claims_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.fulfillmentOrderId],
			foreignColumns: [fulfillmentOrders.id],
			name: "fulfillment_claims_fulfillment_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.returnId],
			foreignColumns: [returns.id],
			name: "fulfillment_claims_return_id_fkey"
		}).onDelete("set null"),
	check("fulfillment_claims_check", sql`((status)::text <> ALL ((ARRAY['approved'::character varying, 'resolved'::character varying])::text[])) OR (resolution IS NOT NULL)`),
	check("fulfillment_claims_resolution_check", sql`(resolution)::text = ANY ((ARRAY['reprint'::character varying, 'wallet_credit'::character varying, 'refund'::character varying, 'none'::character varying])::text[])`),
	check("fulfillment_claims_status_check", sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'submitted'::character varying, 'approved'::character varying, 'rejected'::character varying, 'resolved'::character varying])::text[])`),
	check("fulfillment_claims_type_check", sql`(type)::text = ANY ((ARRAY['damaged'::character varying, 'misprint'::character varying, 'wrong_item'::character varying, 'missing_item'::character varying, 'size_discrepancy'::character varying, 'lost_in_transit'::character varying])::text[])`),
	check("fulfillment_claims_video_required", sql`((type)::text <> ALL ((ARRAY['wrong_item'::character varying, 'missing_item'::character varying])::text[])) OR ((status)::text = 'draft'::text) OR has_unboxing_video`),
]);

export const householdInvitations = pgTable("household_invitations", {
	id: uuid().primaryKey().notNull(),
	householdId: uuid("household_id").notNull(),
	email: varchar({ length: 255 }),
	profileId: uuid("profile_id"),
	tokenHash: varchar("token_hash", { length: 255 }).notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	invitedBy: uuid("invited_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_household_invitations_email").using("btree", table.email.asc().nullsLast().op("text_ops")).where(sql`(email IS NOT NULL)`),
	index("idx_household_invitations_household_id").using("btree", table.householdId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_pending_claim_per_profile").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")).where(sql`(((status)::text = 'pending'::text) AND (profile_id IS NOT NULL))`),
	uniqueIndex("one_pending_join_per_email").using("btree", table.householdId.asc().nullsLast().op("uuid_ops"), table.email.asc().nullsLast().op("text_ops")).where(sql`(((status)::text = 'pending'::text) AND (email IS NOT NULL))`),
	foreignKey({
			columns: [table.householdId],
			foreignColumns: [households.id],
			name: "household_invitations_household_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.invitedBy],
			foreignColumns: [users.id],
			name: "household_invitations_invited_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [profiles.id],
			name: "household_invitations_profile_id_fkey"
		}).onDelete("cascade"),
	unique("household_invitations_token_hash_key").on(table.tokenHash),
	check("household_invitations_check", sql`(email IS NOT NULL) OR (profile_id IS NOT NULL)`),
	check("household_invitations_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'accepted'::character varying, 'expired'::character varying, 'revoked'::character varying])::text[])`),
]);

export const addresses = pgTable("addresses", {
	id: uuid().primaryKey().notNull(),
	profileId: uuid("profile_id").notNull(),
	type: varchar({ length: 10 }).default('shipping').notNull(),
	label: varchar({ length: 50 }),
	recipientName: varchar("recipient_name", { length: 120 }).notNull(),
	phone: varchar({ length: 30 }),
	line1: varchar({ length: 255 }).notNull(),
	line2: varchar({ length: 255 }),
	city: varchar({ length: 100 }).notNull(),
	state: varchar({ length: 100 }),
	postalCode: varchar("postal_code", { length: 20 }).notNull(),
	country: varchar({ length: 2 }).default('IN').notNull(),
	isDefault: boolean("is_default").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_addresses_profile_id").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_default_billing_per_profile").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")).where(sql`(is_default AND ((type)::text = 'billing'::text))`),
	uniqueIndex("one_default_shipping_per_profile").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")).where(sql`(is_default AND ((type)::text = 'shipping'::text))`),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [profiles.id],
			name: "addresses_profile_id_fkey"
		}).onDelete("cascade"),
	check("addresses_type_check", sql`(type)::text = ANY ((ARRAY['shipping'::character varying, 'billing'::character varying])::text[])`),
]);

export const stylingCategorySlots = pgTable("styling_category_slots", {
	categoryId: uuid("category_id").primaryKey().notNull(),
	slotId: uuid("slot_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_category_slots_slot_id").using("btree", table.slotId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "styling_category_slots_category_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.slotId],
			foreignColumns: [stylingSlots.id],
			name: "styling_category_slots_slot_id_fkey"
		}).onDelete("restrict"),
]);

export const stylingSlots = pgTable("styling_slots", {
	id: uuid().primaryKey().notNull(),
	slug: varchar({ length: 30 }).notNull(),
	name: varchar({ length: 60 }).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("styling_slots_slug_key").on(table.slug),
]);

export const stylingSlotRules = pgTable("styling_slot_rules", {
	id: uuid().primaryKey().notNull(),
	sourceSlotId: uuid("source_slot_id").notNull(),
	targetSlotId: uuid("target_slot_id").notNull(),
	weight: integer().default(10).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_slot_rules_target_slot_id").using("btree", table.targetSlotId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.sourceSlotId],
			foreignColumns: [stylingSlots.id],
			name: "styling_slot_rules_source_slot_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetSlotId],
			foreignColumns: [stylingSlots.id],
			name: "styling_slot_rules_target_slot_id_fkey"
		}).onDelete("cascade"),
	unique("styling_slot_rules_source_slot_id_target_slot_id_key").on(table.sourceSlotId, table.targetSlotId),
	check("styling_slot_rules_check", sql`source_slot_id <> target_slot_id`),
	check("styling_slot_rules_weight_check", sql`(weight >= 0) AND (weight <= 100)`),
]);

export const stylingValueAffinity = pgTable("styling_value_affinity", {
	id: uuid().primaryKey().notNull(),
	definitionId: uuid("definition_id").notNull(),
	valueAId: uuid("value_a_id").notNull(),
	valueBId: uuid("value_b_id").notNull(),
	score: integer().notNull(),
	note: varchar({ length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_value_affinity_value_a_id").using("btree", table.valueAId.asc().nullsLast().op("uuid_ops")),
	index("idx_styling_value_affinity_value_b_id").using("btree", table.valueBId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.definitionId],
			foreignColumns: [attributeDefinitions.id],
			name: "styling_value_affinity_definition_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.valueAId],
			foreignColumns: [attributeValues.id],
			name: "styling_value_affinity_value_a_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.valueBId],
			foreignColumns: [attributeValues.id],
			name: "styling_value_affinity_value_b_id_fkey"
		}).onDelete("cascade"),
	unique("styling_value_affinity_definition_id_value_a_id_value_b_id_key").on(table.definitionId, table.valueAId, table.valueBId),
	check("styling_value_affinity_check", sql`value_a_id <> value_b_id`),
	check("styling_value_affinity_score_check", sql`(score >= '-100'::integer) AND (score <= 100)`),
]);

export const stylingOverrides = pgTable("styling_overrides", {
	id: uuid().primaryKey().notNull(),
	sourceProductId: uuid("source_product_id").notNull(),
	targetProductId: uuid("target_product_id").notNull(),
	kind: varchar({ length: 10 }).notNull(),
	priority: integer().default(0).notNull(),
	note: varchar({ length: 255 }),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_overrides_created_by").using("btree", table.createdBy.asc().nullsLast().op("uuid_ops")),
	index("idx_styling_overrides_target_product_id").using("btree", table.targetProductId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "styling_overrides_created_by_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.sourceProductId],
			foreignColumns: [products.id],
			name: "styling_overrides_source_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.targetProductId],
			foreignColumns: [products.id],
			name: "styling_overrides_target_product_id_fkey"
		}).onDelete("cascade"),
	unique("styling_overrides_source_product_id_target_product_id_key").on(table.sourceProductId, table.targetProductId),
	check("styling_overrides_check", sql`source_product_id <> target_product_id`),
	check("styling_overrides_kind_check", sql`(kind)::text = ANY ((ARRAY['pin'::character varying, 'block'::character varying])::text[])`),
]);

export const stylingEvents = pgTable("styling_events", {
	id: uuid().primaryKey().notNull(),
	sourceProductId: uuid("source_product_id").notNull(),
	relatedProductId: uuid("related_product_id"),
	slotId: uuid("slot_id"),
	colorValueId: uuid("color_value_id"),
	kind: varchar({ length: 20 }).notNull(),
	position: smallint(),
	variant: varchar({ length: 30 }),
	contributors: jsonb(),
	userId: uuid("user_id"),
	sessionId: varchar("session_id", { length: 64 }),
	ts: timestamp({ withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_events_related").using("btree", table.relatedProductId.asc().nullsLast().op("timestamptz_ops"), table.kind.asc().nullsLast().op("uuid_ops"), table.ts.desc().nullsFirst().op("uuid_ops")),
	index("idx_styling_events_source").using("btree", table.sourceProductId.asc().nullsLast().op("uuid_ops"), table.ts.desc().nullsFirst().op("uuid_ops")),
	foreignKey({
			columns: [table.colorValueId],
			foreignColumns: [attributeValues.id],
			name: "styling_events_color_value_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.relatedProductId],
			foreignColumns: [products.id],
			name: "styling_events_related_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.slotId],
			foreignColumns: [stylingSlots.id],
			name: "styling_events_slot_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.sourceProductId],
			foreignColumns: [products.id],
			name: "styling_events_source_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "styling_events_user_id_fkey"
		}).onDelete("set null"),
	check("styling_events_kind_check", sql`(kind)::text = ANY ((ARRAY['impression'::character varying, 'click'::character varying, 'add_to_cart'::character varying])::text[])`),
	check("styling_events_position_check", sql`("position" IS NULL) OR ("position" >= 1)`),
]);

export const analyticsSessions = pgTable("analytics_sessions", {
	id: uuid().primaryKey().notNull(),
	sessionId: varchar("session_id", { length: 64 }).notNull(),
	userId: uuid("user_id"),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastSeenAt: timestamp("last_seen_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	pages: varchar({ length: 500 }).array().default([""]).notNull(),
	exitPage: varchar("exit_page", { length: 500 }),
	endedAt: timestamp("ended_at", { withTimezone: true, mode: 'string' }),
	device: jsonb(),
}, (table) => [
	index("idx_analytics_sessions_last_seen_at").using("btree", table.lastSeenAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_analytics_sessions_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "analytics_sessions_user_id_fkey"
		}).onDelete("set null"),
	unique("analytics_sessions_session_id_key").on(table.sessionId),
]);

export const abandonedCarts = pgTable("abandoned_carts", {
	id: uuid().primaryKey().notNull(),
	cartId: uuid("cart_id").notNull(),
	userId: uuid("user_id"),
	email: varchar({ length: 255 }),
	items: jsonb().default([]).notNull(),
	cartTotal: numeric("cart_total", { precision: 12, scale:  2 }).default('0').notNull(),
	abandonedAt: timestamp("abandoned_at", { withTimezone: true, mode: 'string' }).notNull(),
	remindedAt: timestamp("reminded_at", { withTimezone: true, mode: 'string' }),
	status: varchar({ length: 20 }).default('detected').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_abandoned_carts_status_time").using("btree", table.status.asc().nullsLast().op("timestamptz_ops"), table.abandonedAt.desc().nullsFirst().op("text_ops")),
	index("idx_abandoned_carts_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.cartId],
			foreignColumns: [carts.id],
			name: "abandoned_carts_cart_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "abandoned_carts_user_id_fkey"
		}).onDelete("set null"),
	unique("abandoned_carts_cart_id_key").on(table.cartId),
	check("abandoned_carts_cart_total_check", sql`cart_total >= (0)::numeric`),
	check("abandoned_carts_status_check", sql`(status)::text = ANY ((ARRAY['detected'::character varying, 'reminded'::character varying, 'converted'::character varying, 'recovered'::character varying])::text[])`),
]);

export const dailyStats = pgTable("daily_stats", {
	id: uuid().primaryKey().notNull(),
	date: date().notNull(),
	pageViews: integer("page_views").default(0).notNull(),
	uniqueVisitors: integer("unique_visitors").default(0).notNull(),
	exitsByPage: jsonb("exits_by_page").default({}).notNull(),
	conversions: integer().default(0).notNull(),
	revenue: numeric({ precision: 12, scale:  2 }).default('0').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("daily_stats_date_key").on(table.date),
	check("daily_stats_conversions_check", sql`conversions >= 0`),
	check("daily_stats_page_views_check", sql`page_views >= 0`),
	check("daily_stats_revenue_check", sql`revenue >= (0)::numeric`),
	check("daily_stats_unique_visitors_check", sql`unique_visitors >= 0`),
]);

export const supportTickets = pgTable("support_tickets", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id"),
	source: varchar({ length: 20 }).default('account').notNull(),
	orderId: uuid("order_id"),
	guestName: varchar("guest_name", { length: 150 }),
	guestEmail: varchar("guest_email", { length: 255 }),
	subject: varchar({ length: 255 }).notNull(),
	priority: varchar({ length: 20 }).default('medium').notNull(),
	status: varchar({ length: 20 }).default('open').notNull(),
	assignedTo: uuid("assigned_to"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_support_tickets_assignee").using("btree", table.assignedTo.asc().nullsLast().op("uuid_ops")),
	index("idx_support_tickets_guest_email").using("btree", table.guestEmail.asc().nullsLast().op("text_ops")).where(sql`(guest_email IS NOT NULL)`),
	index("idx_support_tickets_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`(order_id IS NOT NULL)`),
	index("idx_support_tickets_source").using("btree", table.source.asc().nullsLast().op("text_ops")),
	index("idx_support_tickets_status_time").using("btree", table.status.asc().nullsLast().op("text_ops"), table.updatedAt.desc().nullsFirst().op("text_ops")),
	index("idx_support_tickets_user_id").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.assignedTo],
			foreignColumns: [users.id],
			name: "support_tickets_assigned_to_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "support_tickets_order_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "support_tickets_user_id_fkey"
		}).onDelete("set null"),
	check("support_tickets_check", sql`(user_id IS NOT NULL) OR ((guest_name IS NOT NULL) AND (guest_email IS NOT NULL))`),
	check("support_tickets_priority_check", sql`(priority)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`),
	check("support_tickets_source_check", sql`(source)::text = ANY ((ARRAY['contact_form'::character varying, 'account'::character varying, 'order'::character varying, 'admin'::character varying])::text[])`),
	check("support_tickets_status_check", sql`(status)::text = ANY ((ARRAY['open'::character varying, 'pending'::character varying, 'resolved'::character varying])::text[])`),
]);

export const supportMessages = pgTable("support_messages", {
	id: uuid().primaryKey().notNull(),
	ticketId: uuid("ticket_id").notNull(),
	sender: varchar({ length: 20 }).notNull(),
	staffId: uuid("staff_id"),
	body: text().notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_support_messages_staff_id").using("btree", table.staffId.asc().nullsLast().op("uuid_ops")).where(sql`(staff_id IS NOT NULL)`),
	index("idx_support_messages_ticket_id").using("btree", table.ticketId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.staffId],
			foreignColumns: [users.id],
			name: "support_messages_staff_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.ticketId],
			foreignColumns: [supportTickets.id],
			name: "support_messages_ticket_id_fkey"
		}).onDelete("cascade"),
	unique("support_messages_ticket_id_created_at_sender_key").on(table.createdAt, table.sender, table.ticketId),
	check("support_messages_sender_check", sql`(sender)::text = ANY ((ARRAY['customer'::character varying, 'staff'::character varying])::text[])`),
]);

export const notifications = pgTable("notifications", {
	id: uuid().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	kind: varchar({ length: 20 }).notNull(),
	title: varchar({ length: 150 }).notNull(),
	body: text(),
	link: varchar({ length: 500 }),
	readAt: timestamp("read_at", { withTimezone: true, mode: 'string' }),
	dedupeKey: varchar("dedupe_key", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_notifications_kind").using("btree", table.kind.asc().nullsLast().op("text_ops")),
	index("idx_notifications_user_read").using("btree", table.userId.asc().nullsLast().op("timestamptz_ops"), table.readAt.asc().nullsLast().op("timestamptz_ops")),
	uniqueIndex("one_notification_per_dedupe_key").using("btree", table.dedupeKey.asc().nullsLast().op("text_ops")).where(sql`(dedupe_key IS NOT NULL)`),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_fkey"
		}).onDelete("cascade"),
	check("notifications_kind_check", sql`(kind)::text = ANY ((ARRAY['order'::character varying, 'cart'::character varying, 'inventory'::character varying, 'payment'::character varying, 'system'::character varying, 'marketing'::character varying, 'refund'::character varying])::text[])`),
]);

export const orders = pgTable("orders", {
	id: uuid().primaryKey().notNull(),
	placedByUserId: uuid("placed_by_user_id"),
	forProfileId: uuid("for_profile_id"),
	forHouseholdId: uuid("for_household_id"),
	guestEmail: varchar("guest_email", { length: 255 }),
	guestName: varchar("guest_name", { length: 150 }),
	guestPhone: varchar("guest_phone", { length: 20 }),
	orderNumber: varchar("order_number", { length: 30 }).notNull(),
	orderType: varchar("order_type", { length: 20 }).default('standard').notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	subtotal: numeric({ precision: 12, scale:  2 }).notNull(),
	shippingFee: numeric("shipping_fee", { precision: 12, scale:  2 }).default('0').notNull(),
	tax: numeric({ precision: 12, scale:  2 }).default('0').notNull(),
	discount: numeric({ precision: 12, scale:  2 }).default('0').notNull(),
	giftCardAmount: numeric("gift_card_amount", { precision: 12, scale:  2 }).default('0').notNull(),
	grandTotal: numeric("grand_total", { precision: 12, scale:  2 }).notNull(),
	currency: char({ length: 3 }).default('INR').notNull(),
	paymentStatus: varchar("payment_status", { length: 20 }).default('pending').notNull(),
	shippingAddress: jsonb("shipping_address").notNull(),
	billingAddress: jsonb("billing_address").notNull(),
	discountCodeId: uuid("discount_code_id"),
	idempotencyKey: varchar("idempotency_key", { length: 255 }),
	cancellableUntil: timestamp("cancellable_until", { withTimezone: true, mode: 'string' }),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	deliverySpeed: varchar("delivery_speed", { length: 10 }).default('standard').notNull(),
	deliveryEstimateFrom: date("delivery_estimate_from"),
	deliveryEstimateTo: date("delivery_estimate_to"),
}, (table) => [
	index("idx_orders_created_at").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_orders_discount_code_id").using("btree", table.discountCodeId.asc().nullsLast().op("uuid_ops")),
	index("idx_orders_for_household_id").using("btree", table.forHouseholdId.asc().nullsLast().op("uuid_ops")),
	index("idx_orders_for_profile").using("btree", table.forProfileId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("uuid_ops")),
	index("idx_orders_guest_email").using("btree", sql`lower((guest_email)::text)`).where(sql`(guest_email IS NOT NULL)`),
	index("idx_orders_order_type").using("btree", table.orderType.asc().nullsLast().op("text_ops")).where(sql`((order_type)::text <> 'standard'::text)`),
	index("idx_orders_payment_status").using("btree", table.paymentStatus.asc().nullsLast().op("text_ops")),
	index("idx_orders_placed_by").using("btree", table.placedByUserId.asc().nullsLast().op("uuid_ops"), table.createdAt.desc().nullsFirst().op("uuid_ops")),
	index("idx_orders_ready_to_submit").using("btree", table.cancellableUntil.asc().nullsLast().op("timestamptz_ops")).where(sql`((status)::text = 'pending'::text)`),
	index("idx_orders_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("one_order_per_idempotency_key").using("btree", sql`COALESCE((placed_by_user_id)::text, ('guest:'::text || lower((g`, sql`idempotency_key`).where(sql`(idempotency_key IS NOT NULL)`),
	foreignKey({
			columns: [table.discountCodeId],
			foreignColumns: [discountCodes.id],
			name: "orders_discount_code_id_fkey"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.forProfileId, table.forHouseholdId],
			foreignColumns: [householdMembers.householdId, householdMembers.profileId],
			name: "orders_for_household_member_fk"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.forProfileId],
			foreignColumns: [profiles.id],
			name: "orders_for_profile_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.placedByUserId],
			foreignColumns: [users.id],
			name: "orders_placed_by_user_id_fkey"
		}).onDelete("restrict"),
	unique("orders_order_number_key").on(table.orderNumber),
	check("orders_buyer_identity", sql`((placed_by_user_id IS NOT NULL) AND (for_profile_id IS NOT NULL) AND (guest_email IS NULL)) OR ((placed_by_user_id IS NULL) AND (for_profile_id IS NULL) AND (guest_email IS NOT NULL) AND (guest_name IS NOT NULL))`),
	check("orders_delivery_speed_check", sql`(delivery_speed)::text = ANY ((ARRAY['standard'::character varying, 'express'::character varying])::text[])`),
	check("orders_discount_check", sql`discount >= (0)::numeric`),
	check("orders_gift_card_amount_check", sql`gift_card_amount >= (0)::numeric`),
	check("orders_grand_total_check", sql`grand_total >= (0)::numeric`),
	check("orders_household_matches_buyer", sql`(placed_by_user_id IS NULL) = (for_household_id IS NULL)`),
	check("orders_order_type_check", sql`(order_type)::text = ANY ((ARRAY['standard'::character varying, 'exchange'::character varying, 'replacement'::character varying])::text[])`),
	check("orders_payment_status_check", sql`(payment_status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])`),
	check("orders_shipping_fee_check", sql`shipping_fee >= (0)::numeric`),
	check("orders_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'processing'::character varying, 'shipped'::character varying, 'delivered'::character varying, 'cancelled'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])`),
	check("orders_subtotal_check", sql`subtotal >= (0)::numeric`),
	check("orders_tax_check", sql`tax >= (0)::numeric`),
]);

export const paymentDocuments = pgTable("payment_documents", {
	id: uuid().primaryKey().notNull(),
	paymentIntentId: uuid("payment_intent_id").notNull(),
	orderId: uuid("order_id").notNull(),
	provider: varchar({ length: 30 }).notNull(),
	documentType: varchar("document_type", { length: 30 }).default('payment_invoice').notNull(),
	providerDocumentId: varchar("provider_document_id", { length: 150 }),
	providerOrderId: varchar("provider_order_id", { length: 150 }),
	providerPaymentId: varchar("provider_payment_id", { length: 150 }),
	url: text(),
	status: varchar({ length: 30 }).notNull(),
	amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
	currency: varchar({ length: 3 }).default('INR').notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
	issuedAt: timestamp("issued_at", { withTimezone: true, mode: 'string' }),
	paidAt: timestamp("paid_at", { withTimezone: true, mode: 'string' }),
	idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
	rawPayload: jsonb("raw_payload").default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_payment_documents_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")),
	index("idx_payment_documents_status").using("btree", table.status.asc().nullsLast().op("text_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "payment_documents_order_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.paymentIntentId],
			foreignColumns: [paymentIntents.id],
			name: "payment_documents_payment_intent_id_fkey"
		}).onDelete("restrict"),
	unique("payment_documents_provider_provider_document_id_key").on(table.provider, table.providerDocumentId),
	unique("payment_documents_payment_intent_id_document_type_key").on(table.documentType, table.paymentIntentId),
	unique("payment_documents_idempotency_key_key").on(table.idempotencyKey),
	check("payment_documents_amount_paise_check", sql`amount_paise > 0`),
	check("payment_documents_document_type_check", sql`(document_type)::text = ANY ((ARRAY['payment_invoice'::character varying, 'gst_invoice'::character varying, 'credit_note'::character varying])::text[])`),
	check("payment_documents_status_check", sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'issued'::character varying, 'partially_paid'::character varying, 'paid'::character varying, 'expired'::character varying, 'cancelled'::character varying, 'failed'::character varying])::text[])`),
]);

export const orderStatusHistory = pgTable("order_status_history", {
	id: uuid().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	fromStatus: varchar("from_status", { length: 20 }),
	toStatus: varchar("to_status", { length: 20 }).notNull(),
	note: varchar({ length: 500 }),
	actor: varchar({ length: 50 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_osh_order_id").using("btree", table.orderId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "order_status_history_order_id_fkey"
		}).onDelete("cascade"),
	check("order_status_history_from_status_check", sql`(from_status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'processing'::character varying, 'shipped'::character varying, 'delivered'::character varying, 'cancelled'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])`),
	check("order_status_history_to_status_check", sql`(to_status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'processing'::character varying, 'shipped'::character varying, 'delivered'::character varying, 'cancelled'::character varying, 'failed'::character varying, 'refunded'::character varying])::text[])`),
]);

export const giftCardTransactions = pgTable("gift_card_transactions", {
	id: uuid().primaryKey().notNull(),
	giftCardId: uuid("gift_card_id").notNull(),
	type: varchar({ length: 20 }).notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	balanceAfter: numeric("balance_after", { precision: 12, scale:  2 }).notNull(),
	orderId: uuid("order_id"),
	actor: varchar({ length: 50 }).notNull(),
	note: varchar({ length: 255 }),
	idempotencyKey: varchar("idempotency_key", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	orderItemId: uuid("order_item_id"),
}, (table) => [
	index("idx_gct_gift_card_id").using("btree", table.giftCardId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("idx_gct_order_id").using("btree", table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`(order_id IS NOT NULL)`),
	uniqueIndex("one_gift_card_adjust_per_key").using("btree", table.giftCardId.asc().nullsLast().op("uuid_ops"), table.idempotencyKey.asc().nullsLast().op("uuid_ops")).where(sql`(idempotency_key IS NOT NULL)`),
	uniqueIndex("one_gift_card_issue").using("btree", table.giftCardId.asc().nullsLast().op("uuid_ops")).where(sql`((type)::text = 'issue'::text)`),
	uniqueIndex("one_gift_card_redeem_per_order").using("btree", table.giftCardId.asc().nullsLast().op("uuid_ops"), table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`((type)::text = 'redeem'::text)`),
	uniqueIndex("one_gift_card_reversal_per_order").using("btree", table.giftCardId.asc().nullsLast().op("uuid_ops"), table.orderId.asc().nullsLast().op("uuid_ops")).where(sql`((type)::text = 'reversal'::text)`),
	uniqueIndex("one_gift_card_reversal_per_order_item").using("btree", table.giftCardId.asc().nullsLast().op("uuid_ops"), table.orderItemId.asc().nullsLast().op("uuid_ops")).where(sql`((order_item_id IS NOT NULL) AND ((type)::text = 'reversal'::text))`),
	foreignKey({
			columns: [table.giftCardId],
			foreignColumns: [giftCards.id],
			name: "gift_card_transactions_gift_card_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.orderId],
			foreignColumns: [orders.id],
			name: "gift_card_transactions_order_id_fkey"
		}).onDelete("restrict"),
	check("gift_card_transactions_amount_check", sql`amount > (0)::numeric`),
	check("gift_card_transactions_balance_after_check", sql`balance_after >= (0)::numeric`),
	check("gift_card_transactions_check", sql`((type)::text <> ALL ((ARRAY['redeem'::character varying, 'reversal'::character varying])::text[])) OR (order_id IS NOT NULL)`),
	check("gift_card_transactions_check1", sql`((type)::text <> 'adjust'::text) OR (idempotency_key IS NOT NULL)`),
	check("gift_card_transactions_type_check", sql`(type)::text = ANY ((ARRAY['issue'::character varying, 'redeem'::character varying, 'reversal'::character varying, 'adjust'::character varying])::text[])`),
]);

export const rolePermissions = pgTable("role_permissions", {
	roleId: uuid("role_id").notNull(),
	permissionId: uuid("permission_id").notNull(),
}, (table) => [
	index("idx_role_permissions_permission_id").using("btree", table.permissionId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.permissionId],
			foreignColumns: [permissions.id],
			name: "role_permissions_permission_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "role_permissions_role_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.permissionId, table.roleId], name: "role_permissions_pkey"}),
]);

export const userRoles = pgTable("user_roles", {
	userId: uuid("user_id").notNull(),
	roleId: uuid("role_id").notNull(),
}, (table) => [
	index("idx_user_roles_role_id").using("btree", table.roleId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "user_roles_role_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_roles_user_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.roleId, table.userId], name: "user_roles_pkey"}),
]);

export const blogPostTags = pgTable("blog_post_tags", {
	blogId: uuid("blog_id").notNull(),
	tagId: uuid("tag_id").notNull(),
}, (table) => [
	index("idx_blog_post_tags_tag_id").using("btree", table.tagId.asc().nullsLast().op("uuid_ops"), table.blogId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.blogId],
			foreignColumns: [blogs.id],
			name: "blog_post_tags_blog_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.tagId],
			foreignColumns: [blogTags.id],
			name: "blog_post_tags_tag_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.blogId, table.tagId], name: "blog_post_tags_pkey"}),
]);

export const collectionProducts = pgTable("collection_products", {
	collectionId: uuid("collection_id").notNull(),
	productId: uuid("product_id").notNull(),
	position: integer().default(0).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.collectionId],
			foreignColumns: [collections.id],
			name: "collection_products_collection_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "collection_products_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.collectionId, table.productId], name: "collection_products_pkey"}),
]);

export const blogPostMedia = pgTable("blog_post_media", {
	blogId: uuid("blog_id").notNull(),
	mediaId: uuid("media_id").notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
}, (table) => [
	index("idx_blog_post_media_media_id").using("btree", table.mediaId.asc().nullsLast().op("uuid_ops"), table.blogId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.blogId],
			foreignColumns: [blogs.id],
			name: "blog_post_media_blog_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.mediaId],
			foreignColumns: [media.id],
			name: "blog_post_media_media_id_fkey"
		}).onDelete("restrict"),
	primaryKey({ columns: [table.blogId, table.mediaId], name: "blog_post_media_pkey"}),
]);

export const stateTransitions = pgTable("state_transitions", {
	machine: varchar({ length: 30 }).notNull(),
	fromState: varchar("from_state", { length: 30 }).notNull(),
	toState: varchar("to_state", { length: 30 }).notNull(),
}, (table) => [
	primaryKey({ columns: [table.fromState, table.machine, table.toState], name: "state_transitions_pkey"}),
]);

export const productVariantAttributeValues = pgTable("product_variant_attribute_values", {
	variantId: uuid("variant_id").notNull(),
	productId: uuid("product_id").notNull(),
	definitionId: uuid("definition_id").notNull(),
	valueId: uuid("value_id").notNull(),
}, (table) => [
	index("idx_pvav_product_id").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_pvav_value_id").using("btree", table.valueId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productId, table.definitionId, table.valueId],
			foreignColumns: [productAttributeLinkValues.productId, productAttributeLinkValues.definitionId, productAttributeLinkValues.valueId],
			name: "product_variant_attribute_val_product_id_definition_id_val_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId, table.definitionId],
			foreignColumns: [productAttributeLinks.productId, productAttributeLinks.definitionId],
			name: "product_variant_attribute_values_product_id_definition_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.variantId, table.productId],
			foreignColumns: [productVariants.id, productVariants.productId],
			name: "product_variant_attribute_values_variant_id_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.definitionId, table.variantId], name: "product_variant_attribute_values_pkey"}),
]);

export const productAttributeLinkValues = pgTable("product_attribute_link_values", {
	productId: uuid("product_id").notNull(),
	definitionId: uuid("definition_id").notNull(),
	valueId: uuid("value_id").notNull(),
	priceAdjustment: numeric("price_adjustment", { precision: 12, scale:  2 }),
	position: smallint().default(0).notNull(),
}, (table) => [
	index("idx_palv_value_id").using("btree", table.valueId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.definitionId],
			foreignColumns: [attributeDefinitions.id],
			name: "product_attribute_link_values_definition_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_attribute_link_values_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.valueId],
			foreignColumns: [attributeValues.id],
			name: "product_attribute_link_values_value_id_fkey"
		}).onDelete("restrict"),
	primaryKey({ columns: [table.definitionId, table.productId, table.valueId], name: "product_attribute_link_values_pkey"}),
	check("product_attribute_link_values_position_check", sql`"position" >= 0`),
	check("product_attribute_link_values_price_adjustment_check", sql`price_adjustment >= (0)::numeric`),
]);

export const productAttributeLinks = pgTable("product_attribute_links", {
	productId: uuid("product_id").notNull(),
	definitionId: uuid("definition_id").notNull(),
	isVariantAxis: boolean("is_variant_axis").default(false).notNull(),
	variantAxisPosition: smallint("variant_axis_position"),
	axisLabel: varchar("axis_label", { length: 50 }),
	displayPosition: smallint("display_position"),
}, (table) => [
	uniqueIndex("idx_pal_variant_axis_position").using("btree", table.productId.asc().nullsLast().op("int2_ops"), table.variantAxisPosition.asc().nullsLast().op("int2_ops")).where(sql`is_variant_axis`),
	foreignKey({
			columns: [table.definitionId],
			foreignColumns: [attributeDefinitions.id],
			name: "product_attribute_links_definition_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_attribute_links_product_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.definitionId, table.productId], name: "product_attribute_links_pkey"}),
	check("product_attribute_links_check", sql`(NOT is_variant_axis) OR (variant_axis_position IS NOT NULL)`),
	check("product_attribute_links_display_position_check", sql`(display_position IS NULL) OR (display_position >= 0)`),
	check("product_attribute_links_variant_axis_position_check", sql`(variant_axis_position IS NULL) OR (variant_axis_position >= 0)`),
]);

export const householdMembers = pgTable("household_members", {
	householdId: uuid("household_id").notNull(),
	profileId: uuid("profile_id").notNull(),
	role: varchar({ length: 10 }).default('member').notNull(),
	joinedAt: timestamp("joined_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	leftAt: timestamp("left_at", { withTimezone: true, mode: 'string' }),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_household_members_profile_id").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")),
	uniqueIndex("one_active_household_per_profile").using("btree", table.profileId.asc().nullsLast().op("uuid_ops")).where(sql`(left_at IS NULL)`),
	foreignKey({
			columns: [table.householdId],
			foreignColumns: [households.id],
			name: "household_members_household_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [profiles.id],
			name: "household_members_profile_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.householdId, table.profileId], name: "household_members_pkey"}),
	check("household_members_role_check", sql`(role)::text = ANY ((ARRAY['manager'::character varying, 'member'::character varying])::text[])`),
]);

export const profileSizePreferences = pgTable("profile_size_preferences", {
	profileId: uuid("profile_id").notNull(),
	categoryId: uuid("category_id").notNull(),
	sizeDefinitionId: uuid("size_definition_id").notNull(),
	sizeValueId: uuid("size_value_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_psp_category_id").using("btree", table.categoryId.asc().nullsLast().op("uuid_ops")),
	index("idx_psp_size_definition_id").using("btree", table.sizeDefinitionId.asc().nullsLast().op("uuid_ops")),
	index("idx_psp_size_value_id").using("btree", table.sizeValueId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [categories.id],
			name: "profile_size_preferences_category_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [profiles.id],
			name: "profile_size_preferences_profile_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.sizeDefinitionId],
			foreignColumns: [attributeDefinitions.id],
			name: "profile_size_preferences_size_definition_id_fkey"
		}).onDelete("restrict"),
	foreignKey({
			columns: [table.sizeDefinitionId, table.sizeValueId],
			foreignColumns: [attributeValues.id, attributeValues.definitionId],
			name: "profile_size_preferences_size_definition_id_size_value_id_fkey"
		}).onDelete("restrict"),
	primaryKey({ columns: [table.categoryId, table.profileId], name: "profile_size_preferences_pkey"}),
]);

export const stylingCoPurchase = pgTable("styling_co_purchase", {
	productAId: uuid("product_a_id").notNull(),
	productBId: uuid("product_b_id").notNull(),
	score: integer().default(0).notNull(),
	ordersCount: integer("orders_count").default(0).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_styling_co_purchase_product_b_id").using("btree", table.productBId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.productAId],
			foreignColumns: [products.id],
			name: "styling_co_purchase_product_a_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productBId],
			foreignColumns: [products.id],
			name: "styling_co_purchase_product_b_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.productAId, table.productBId], name: "styling_co_purchase_pkey"}),
	check("styling_co_purchase_check", sql`product_a_id <> product_b_id`),
	check("styling_co_purchase_orders_count_check", sql`orders_count >= 0`),
	check("styling_co_purchase_score_check", sql`(score >= 0) AND (score <= 100)`),
]);
