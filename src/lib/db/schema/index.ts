import { pgTable, uuid, varchar, text, timestamp, integer, numeric, jsonb, real, index, uniqueIndex } from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    role: varchar('role', { length: 20 }).notNull().default('user'),
    stripeCustomerId: varchar('stripe_customer_id', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)]
);

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    stripeSubscriptionId: varchar('stripe_subscription_id', { length: 255 }),
    tier: varchar('tier', { length: 50 }).notNull().default('basic'),
    status: varchar('status', { length: 50 }).notNull().default('inactive'),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('subscriptions_user_id_idx').on(t.userId)]
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 500 }).notNull(),
    address: text('address'),
    language: varchar('language', { length: 5 }).notNull().default('he'),
    engineeringCode: varchar('engineering_code', { length: 20 }).default('SI'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('projects_user_id_idx').on(t.userId),
    index('projects_created_at_idx').on(t.createdAt),
    index('projects_deleted_at_idx').on(t.deletedAt),
  ]
);

export const files = pgTable(
  'files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    filename: varchar('filename', { length: 500 }).notNull(),
    originalName: varchar('original_name', { length: 500 }).notNull(),
    mime: varchar('mime', { length: 100 }).notNull(),
    size: integer('size').notNull(),
    path: text('path').notNull(),
    fileType: varchar('file_type', { length: 20 }).notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('files_project_id_idx').on(t.projectId),
    index('files_uploaded_at_idx').on(t.uploadedAt),
  ]
);

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id').references(() => files.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 30 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('queued'),
    progress: integer('progress').notNull().default(0),
    resultPath: text('result_path'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('jobs_project_id_idx').on(t.projectId),
    index('jobs_file_id_idx').on(t.fileId),
    index('jobs_created_at_idx').on(t.createdAt),
  ]
);

export const plans = pgTable(
  'plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => files.id, { onDelete: 'cascade' }),
    floorsCount: integer('floors_count').notNull().default(1),
    scale: varchar('scale', { length: 50 }),
    rawMeta: jsonb('raw_meta'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('plans_project_id_idx').on(t.projectId)]
);

export const rooms = pgTable(
  'rooms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id, { onDelete: 'cascade' }),
    floorNo: integer('floor_no').notNull().default(1),
    name: varchar('name', { length: 255 }).notNull(),
    areaM2: numeric('area_m2', { precision: 12, scale: 4 }),
    bbox: jsonb('bbox'),
    dimensions: jsonb('dimensions'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('rooms_plan_id_idx').on(t.planId)]
);

export const elements = pgTable(
  'elements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 30 }).notNull(),
    geometry: jsonb('geometry'),
    dimensions: jsonb('dimensions'),
    confidenceScore: real('confidence_score').notNull().default(0),
    status: varchar('status', { length: 20 }).notNull().default('manual'),
    correctedBy: uuid('corrected_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('elements_plan_id_idx').on(t.planId)]
);

export const calculations = pgTable(
  'calculations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    floorNo: integer('floor_no'),
    itemKey: varchar('item_key', { length: 100 }).notNull(),
    description: text('description').notNull(),
    unit: varchar('unit', { length: 30 }).notNull(),
    quantity: numeric('quantity', { precision: 14, scale: 4 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }),
    total: numeric('total', { precision: 14, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('calculations_project_id_idx').on(t.projectId),
    index('calculations_created_at_idx').on(t.createdAt),
  ]
);

export const engineeringRules = pgTable(
  'engineering_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    code: varchar('code', { length: 20 }).notNull(),
    jsonConfig: jsonb('json_config').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('engineering_rules_code_idx').on(t.code)]
);

export const boqItems = pgTable(
  'boq_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    itemNo: integer('item_no').notNull(),
    itemKey: varchar('item_key', { length: 100 }).notNull(),
    descriptionHe: text('description_he').notNull(),
    unit: varchar('unit', { length: 30 }).notNull(),
    quantity: numeric('quantity', { precision: 14, scale: 4 }).notNull(),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }),
    total: numeric('total', { precision: 14, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('boq_items_project_id_idx').on(t.projectId),
    uniqueIndex('boq_items_project_item_key_idx').on(t.projectId, t.itemKey),
  ]
);

export const corrections = pgTable(
  'corrections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    elementId: uuid('element_id')
      .notNull()
      .references(() => elements.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    originalDimensions: jsonb('original_dimensions'),
    correctedDimensions: jsonb('corrected_dimensions').notNull(),
    action: varchar('action', { length: 20 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('corrections_element_id_idx').on(t.elementId)]
);

export const revokedTokens = pgTable('revoked_tokens', {
  jti: varchar('jti', { length: 64 }).primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});
