import { boolean, char, integer, pgTable, primaryKey, text, timestamp, varchar } from 'drizzle-orm/pg-core'

export const authUsers = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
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
  planName: varchar('plan_name', { length: 80 }).notNull().default('Frame Premium'),
  currency: char('currency', { length: 3 }).notNull().default('USD'),
  priceCents: integer('price_cents').notNull().default(999),
  paymentInstructions: text('payment_instructions').notNull().default(''),
  paymentUrl: text('payment_url'),
  supportEmail: varchar('support_email', { length: 254 }),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const videoPaymentRequests = pgTable('video_payment_requests', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: char('currency', { length: 3 }).notNull(),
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
