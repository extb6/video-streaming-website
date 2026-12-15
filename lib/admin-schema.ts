import { boolean, char, integer, jsonb, numeric, pgTable, primaryKey, smallint, text, timestamp, varchar } from 'drizzle-orm/pg-core'

export type PremiumPlan = { id: string; name: string; monthlyPriceCents: number; yearlyDiscountCents: number }

export const authUsers = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('user'),
  banned: boolean('banned').notNull().default(false),
  banReason: text('banReason'),
  banExpires: timestamp('banExpires'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const videoAdmins = pgTable('video_admins', {
  userId: text('user_id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoCategories = pgTable('video_categories', {
  name: text('name').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoAds = pgTable('video_ads', {
  id: text('id').primaryKey(),
  title: varchar('title', { length: 120 }).notNull(),
  body: text('body').notNull().default(''),
  imageUrl: text('image_url'),
  targetUrl: text('target_url').notNull(),
  campaignCode: varchar('campaign_code', { length: 40 }),
  status: text('status').notNull().default('draft'),
  startAt: timestamp('start_at', { withTimezone: true }),
  endAt: timestamp('end_at', { withTimezone: true }),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoPaymentSettings = pgTable('video_payment_settings', {
  id: integer('id').primaryKey().default(1),
  planName: varchar('plan_name', { length: 80 }).notNull().default('cursory.click Premium'),
  currency: char('currency', { length: 3 }).notNull().default('USD'),
  priceCents: integer('price_cents').notNull().default(280),
  plans: jsonb('plans').$type<PremiumPlan[]>().notNull().default([
    { id: 'starter', name: 'Starter', monthlyPriceCents: 280, yearlyDiscountCents: 600 },
    { id: 'creator', name: 'Creator', monthlyPriceCents: 1189, yearlyDiscountCents: 2000 },
    { id: 'pro', name: 'Pro', monthlyPriceCents: 2499, yearlyDiscountCents: 4800 },
    { id: 'studio', name: 'Studio', monthlyPriceCents: 4999, yearlyDiscountCents: 12000 },
  ]),
  paymentInstructions: text('payment_instructions').notNull().default(''),
  paymentUrl: text('payment_url'),
  supportEmail: varchar('support_email', { length: 254 }),
  bankDepositEnabled: boolean('bank_deposit_enabled').notNull().default(true),
  cryptoDepositEnabled: boolean('crypto_deposit_enabled').notNull().default(false),
  cryptoPayCurrency: varchar('crypto_pay_currency', { length: 32 }).notNull().default('usdttrc20'),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoFundRequests = pgTable('video_fund_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: char('currency', { length: 3 }).notNull(),
  paymentReference: varchar('payment_reference', { length: 200 }).notNull(),
  status: text('status').notNull().default('pending'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNote: varchar('review_note', { length: 500 }),
  paymentMethod: text('payment_method').notNull().default('bank'),
  providerInvoiceId: text('provider_invoice_id'),
  providerPaymentId: text('provider_payment_id'),
  invoiceUrl: text('invoice_url'),
  payCurrency: varchar('pay_currency', { length: 32 }),
  payAmount: numeric('pay_amount', { precision: 30, scale: 12, mode: 'number' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  paymentStatus: text('payment_status').notNull().default('waiting'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoPaymentRequests = pgTable('video_payment_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: char('currency', { length: 3 }).notNull(),
  planName: varchar('plan_name', { length: 80 }).notNull().default('Starter'),
  billingInterval: varchar('billing_interval', { length: 10 }).notNull().default('monthly'),
  paymentReference: varchar('payment_reference', { length: 200 }).notNull(),
  status: text('status').notNull().default('pending'),
  verifiedBy: text('verified_by'),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  reviewNote: varchar('review_note', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoSubscriptions = pgTable('video_subscriptions', {
  userId: text('user_id').primaryKey(),
  status: text('status').notNull().default('free'),
  currentPeriodStart: timestamp('current_period_start', { withTimezone: true }),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  currentPaymentRequestId: text('current_payment_request_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoWatchHistory = pgTable('video_watch_history', {
  userId: text('user_id').notNull(),
  videoId: text('video_id').notNull(),
  lastPositionSeconds: integer('last_position_seconds').notNull().default(0),
  watchedAt: timestamp('watched_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.userId, table.videoId] })])

export const videoWallets = pgTable('video_wallets', {
  userId: text('user_id').primaryKey(),
  balanceCents: integer('balance_cents').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoWalletTransactions = pgTable('video_wallet_transactions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  actorId: text('actor_id').notNull(),
  kind: text('kind').notNull(),
  amountCents: integer('amount_cents').notNull(),
  balanceAfterCents: integer('balance_after_cents').notNull(),
  note: varchar('note', { length: 500 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoNotifications = pgTable('video_notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: varchar('title', { length: 120 }).notNull(),
  body: text('body').notNull(),
  actionUrl: text('action_url'),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoNotificationTemplates = pgTable('video_notification_templates', {
  eventKey: varchar('event_key', { length: 64 }).primaryKey(),
  label: varchar('label', { length: 120 }).notNull(),
  inAppEnabled: boolean('in_app_enabled').notNull().default(true),
  emailEnabled: boolean('email_enabled').notNull().default(true),
  titleTemplate: varchar('title_template', { length: 120 }).notNull(),
  bodyTemplate: varchar('body_template', { length: 2000 }).notNull(),
  emailSubjectTemplate: varchar('email_subject_template', { length: 200 }).notNull(),
  emailBodyTemplate: text('email_body_template').notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoSiteSettings = pgTable('video_site_settings', {
  id: smallint('id').primaryKey().default(1),
  projectName: varchar('project_name', { length: 80 }).notNull(),
  tagline: varchar('tagline', { length: 160 }).notNull(),
  description: varchar('description', { length: 500 }).notNull(),
  logoUrl: text('logo_url'),
  supportEmail: varchar('support_email', { length: 254 }),
  videosPerRow: integer('videos_per_row').notNull().default(2),
  videosPerPage: integer('videos_per_page').notNull().default(24),
  seoTitle: varchar('seo_title', { length: 70 }).notNull().default('cursory.click — Stories worth watching'),
  seoDescription: varchar('seo_description', { length: 300 }).notNull().default('Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.'),
  seoKeywords: varchar('seo_keywords', { length: 1200 }).notNull().default('video streaming, independent creators, stories, watch videos, short films'),
  seoSocialTitle: varchar('seo_social_title', { length: 70 }).notNull().default('Stories worth watching | cursory.click'),
  seoSocialDescription: varchar('seo_social_description', { length: 300 }).notNull().default('A home for remarkable videos and the creators who make them. Discover your next story on cursory.click.'),
  seoImageUrl: text('seo_image_url').notNull().default('/seo-banner.png'),
  canonicalUrl: varchar('canonical_url', { length: 2048 }).notNull().default(''),
  socialFacebookUrl: text('social_facebook_url').notNull().default(''),
  socialInstagramUrl: text('social_instagram_url').notNull().default(''),
  socialYoutubeUrl: text('social_youtube_url').notNull().default(''),
  socialTiktokUrl: text('social_tiktok_url').notNull().default(''),
  socialXUrl: text('social_x_url').notNull().default(''),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoSmtpSettings = pgTable('video_smtp_settings', {
  id: smallint('id').primaryKey().default(1),
  host: varchar('host', { length: 255 }).notNull(),
  port: integer('port').notNull(),
  secure: boolean('secure').notNull().default(false),
  username: varchar('username', { length: 255 }),
  passwordCiphertext: text('password_ciphertext'),
  passwordIv: text('password_iv'),
  passwordAuthTag: text('password_auth_tag'),
  fromName: varchar('from_name', { length: 120 }).notNull(),
  fromEmail: varchar('from_email', { length: 254 }).notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoMemberStatus = pgTable('video_member_status', {
  userId: text('user_id').primaryKey(),
  status: text('status').notNull().default('active'),
  note: varchar('note', { length: 500 }),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoReactions = pgTable('video_reactions', {
  userId: text('user_id').notNull(),
  videoId: text('video_id').notNull(),
  reaction: text('reaction').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.userId, table.videoId] })])

export const videoComments = pgTable('video_comments', {
  id: text('id').primaryKey(),
  videoId: text('video_id').notNull(),
  userId: text('user_id').notNull(),
  body: varchar('body', { length: 2000 }).notNull(),
  adminReply: text('admin_reply'),
  adminReplyBy: text('admin_reply_by'),
  adminReplyAt: timestamp('admin_reply_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoAnnouncements = pgTable('video_announcements', {
  id: text('id').primaryKey(),
  title: varchar('title', { length: 120 }).notNull(),
  body: varchar('body', { length: 2000 }).notNull(),
  isPinned: boolean('is_pinned').notNull().default(false),
  isPublished: boolean('is_published').notNull().default(true),
  createdBy: text('created_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoKycSubmissions = pgTable('video_kyc_submissions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  legalName: text('legal_name').notNull(),
  countryCode: char('country_code', { length: 2 }).notNull(),
  idType: text('id_type').notNull(),
  documentPath: text('document_path'),
  status: text('status').notNull().default('pending'),
  reviewNote: varchar('review_note', { length: 500 }),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoPublisherRequests = pgTable('video_publisher_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  displayName: text('display_name').notNull(),
  bio: varchar('bio', { length: 1000 }).notNull().default(''),
  status: text('status').notNull().default('pending'),
  reviewNote: varchar('review_note', { length: 500 }),
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoPublishers = pgTable('video_publishers', {
  userId: text('user_id').primaryKey(),
  approvedBy: text('approved_by').notNull(),
  approvedAt: timestamp('approved_at', { withTimezone: true }).notNull().defaultNow(),
})
