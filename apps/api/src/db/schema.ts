import {
  pgTable,
  uuid,
  text,
  timestamp,
  vector,
  integer,
  jsonb,
  date,
} from "drizzle-orm/pg-core";

export type MessageSource = {
  documentId: string;
  title: string;
  content: string;
};

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const chunks = pgTable("chunks", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").references(() => documents.id).notNull(),
  content: text("content").notNull(),
  embedding: vector("embedding", { dimensions: 768 }),
  chunkIndex: integer("chunk_index").notNull(),
});

export const assets = pgTable("assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderNumber: text("order_number").notNull().unique(),
  siteName: text("site_name").notNull(),
  status: text("status", {
    enum: ["pending", "confirmed", "partially_delivered", "delivered", "cancelled"],
  }).notNull(),
  orderedAt: timestamp("ordered_at").defaultNow().notNull(),
  notes: text("notes"),
});

export const orderLines = pgTable("order_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").references(() => orders.id).notNull(),
  assetId: uuid("asset_id").references(() => assets.id).notNull(),
  quantityOrdered: integer("quantity_ordered").notNull(),
});

export const deliveries = pgTable("deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  deliveryNumber: text("delivery_number").notNull().unique(),
  orderId: uuid("order_id").references(() => orders.id).notNull(),
  status: text("status", {
    enum: ["scheduled", "in_transit", "delivered", "partial", "failed"],
  }).notNull(),
  scheduledDate: date("scheduled_date").notNull(),
  deliveredAt: timestamp("delivered_at"),
  carrier: text("carrier").notNull(),
  notes: text("notes"),
});

export const deliveryLines = pgTable("delivery_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  deliveryId: uuid("delivery_id").references(() => deliveries.id).notNull(),
  assetId: uuid("asset_id").references(() => assets.id).notNull(),
  quantityShipped: integer("quantity_shipped").notNull(),
  quantityReceived: integer("quantity_received").notNull().default(0),
  status: text("status", {
    enum: ["pending", "received", "missing", "damaged"],
  }).notNull(),
  issueReason: text("issue_reason"),
});

export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").references(() => conversations.id).notNull(),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  sources: jsonb("sources").$type<MessageSource[]>(),
  createdAt: timestamp("created_at").defaultNow(),
});
