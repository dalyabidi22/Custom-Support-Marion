import { db } from "./client.js";
import {
  assets,
  chunks,
  deliveries,
  deliveryLines,
  documents,
  orderLines,
  orders,
} from "./schema.js";
import { indexDocumentContent } from "../rag/index-document.js";
import { indexAllRagSources } from "../rag/index-markdown.js";
import { loadOrderContext } from "../logistics/order-context.js";
import { buildOrderIndexChunks } from "../logistics/format-context.js";

type AssetSeed = {
  sku: string;
  name: string;
  category: string;
  description: string;
};

type OrderLineSeed = {
  sku: string;
  quantity: number;
};

type DeliveryLineSeed = {
  sku: string;
  quantityShipped: number;
  quantityReceived: number;
  status: "pending" | "received" | "missing" | "damaged";
  issueReason?: string;
};

const ASSETS: AssetSeed[] = [
  { sku: "TL-HAM-001", name: "Claw Hammer 16oz", category: "Hand Tools", description: "Steel claw hammer for framing work." },
  { sku: "TL-DRL-002", name: "Cordless Drill 18V", category: "Power Tools", description: "Brushless cordless drill with two batteries." },
  { sku: "TL-SAW-003", name: "Circular Saw 7-1/4", category: "Power Tools", description: "Lightweight circular saw for lumber cuts." },
  { sku: "TL-HLV-004", name: "Safety Helmet", category: "PPE", description: "ANSI-rated hard hat, white." },
  { sku: "TL-VST-005", name: "High-Vis Vest", category: "PPE", description: "Class 2 reflective safety vest." },
  { sku: "TL-TPE-006", name: "Measuring Tape 8m", category: "Hand Tools", description: "Locking tape measure with belt clip." },
  { sku: "TL-LVL-007", name: "Spirit Level 120cm", category: "Hand Tools", description: "Aluminum level with three vials." },
  { sku: "TL-GRN-008", name: "Angle Grinder 4.5", category: "Power Tools", description: "Angle grinder for metal and masonry." },
  { sku: "TL-WBL-009", name: "Wheelbarrow", category: "Equipment", description: "Contractor wheelbarrow, 90L capacity." },
  { sku: "TL-GLV-010", name: "Work Gloves Pair", category: "PPE", description: "Cut-resistant work gloves, size L." },
];

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

async function clearOperationalData() {
  await db.delete(deliveryLines);
  await db.delete(deliveries);
  await db.delete(orderLines);
  await db.delete(orders);
  await db.delete(assets);
  await db.delete(chunks);
  await db.delete(documents);
}

async function insertAssetCatalog() {
  const assetIds = new Map<string, string>();

  for (const asset of ASSETS) {
    const [row] = await db.insert(assets).values(asset).returning({ id: assets.id, sku: assets.sku });
    if (!row) throw new Error(`Failed to insert asset ${asset.sku}`);
    assetIds.set(row.sku, row.id);
  }

  return assetIds;
}

async function createOrder(
  assetIds: Map<string, string>,
  input: {
    orderNumber: string;
    siteName: string;
    status: "pending" | "confirmed" | "partially_delivered" | "delivered" | "cancelled";
    orderedAt: Date;
    notes?: string;
    lines: OrderLineSeed[];
  },
) {
  const [order] = await db.insert(orders).values({
    orderNumber: input.orderNumber,
    siteName: input.siteName,
    status: input.status,
    orderedAt: input.orderedAt,
    notes: input.notes ?? null,
  }).returning();

  if (!order) throw new Error(`Failed to create order ${input.orderNumber}`);

  for (const line of input.lines) {
    const assetId = assetIds.get(line.sku);
    if (!assetId) throw new Error(`Unknown asset sku ${line.sku}`);

    await db.insert(orderLines).values({
      orderId: order.id,
      assetId,
      quantityOrdered: line.quantity,
    });
  }

  return order;
}

async function createDelivery(
  assetIds: Map<string, string>,
  input: {
    deliveryNumber: string;
    orderId: string;
    status: "scheduled" | "in_transit" | "delivered" | "partial" | "failed";
    scheduledDate: Date;
    deliveredAt?: Date;
    carrier: string;
    notes?: string;
    lines: DeliveryLineSeed[];
  },
) {
  const [delivery] = await db.insert(deliveries).values({
    deliveryNumber: input.deliveryNumber,
    orderId: input.orderId,
    status: input.status,
    scheduledDate: formatDate(input.scheduledDate),
    deliveredAt: input.deliveredAt ?? null,
    carrier: input.carrier,
    notes: input.notes ?? null,
  }).returning();

  if (!delivery) throw new Error(`Failed to create delivery ${input.deliveryNumber}`);

  for (const line of input.lines) {
    const assetId = assetIds.get(line.sku);
    if (!assetId) throw new Error(`Unknown asset sku ${line.sku}`);

    await db.insert(deliveryLines).values({
      deliveryId: delivery.id,
      assetId,
      quantityShipped: line.quantityShipped,
      quantityReceived: line.quantityReceived,
      status: line.status,
      issueReason: line.issueReason ?? null,
    });
  }

  return delivery;
}

async function indexAssetCatalog() {
  const rows = await db.select().from(assets);
  const paragraphs = rows.map(
    (asset) =>
      `Asset ${asset.sku}: ${asset.name} (${asset.category}). ${asset.description ?? "No description."}`,
  );

  const [doc] = await db.insert(documents).values({
    title: "Construction Asset Catalog",
    content: paragraphs.join("\n\n"),
  }).returning();

  if (!doc) throw new Error("Failed to create asset catalog document");
  await indexDocumentContent(doc.id, paragraphs);
}

async function indexOrderKnowledge(orderNumber: string) {
  const context = await loadOrderContext(orderNumber);
  if (!context) return;

  const { order } = context;
  const chunks = buildOrderIndexChunks(context);
  const content = chunks.join("\n\n");

  const [doc] = await db.insert(documents).values({
    title: `Order ${order.orderNumber} - ${order.siteName}`,
    content,
  }).returning();

  if (!doc) throw new Error(`Failed to index order ${orderNumber}`);
  await indexDocumentContent(doc.id, chunks);
}

export async function reindexKnowledgeBase() {
  const orderRows = await db.select({ orderNumber: orders.orderNumber }).from(orders);

  await db.delete(chunks);
  await db.delete(documents);

  await indexAssetCatalog();
  const faqDocs = await indexAllRagSources();
  console.log(`Indexed ${faqDocs.length} FAQ document(s) for RAG inspection.`);
  for (const row of orderRows) {
    await indexOrderKnowledge(row.orderNumber);
  }
}

export async function seedConstructionLogistics() {
  await clearOperationalData();

  const assetIds = await insertAssetCatalog();
  const now = new Date();

  const orderA = await createOrder(assetIds, {
    orderNumber: "ORD-2024-001",
    siteName: "Riverside Tower",
    status: "partially_delivered",
    orderedAt: addDays(now, -10),
    notes: "Priority framing phase.",
    lines: [
      { sku: "TL-HAM-001", quantity: 10 },
      { sku: "TL-HLV-004", quantity: 8 },
      { sku: "TL-DRL-002", quantity: 4 },
    ],
  });

  await createDelivery(assetIds, {
    deliveryNumber: "DEL-2024-001",
    orderId: orderA.id,
    status: "partial",
    scheduledDate: addDays(now, -3),
    deliveredAt: addDays(now, -3),
    carrier: "BuildTrans Logistics",
    notes: "Partial delivery due to warehouse stock issue.",
    lines: [
      { sku: "TL-HLV-004", quantityShipped: 8, quantityReceived: 8, status: "received" },
      { sku: "TL-DRL-002", quantityShipped: 4, quantityReceived: 4, status: "received" },
      {
        sku: "TL-HAM-001",
        quantityShipped: 10,
        quantityReceived: 0,
        status: "missing",
        issueReason: "Hammer stock unavailable at warehouse; replenishment expected in 5 days.",
      },
    ],
  });

  await createDelivery(assetIds, {
    deliveryNumber: "DEL-2024-002",
    orderId: orderA.id,
    status: "scheduled",
    scheduledDate: addDays(now, 2),
    carrier: "BuildTrans Logistics",
    notes: "Follow-up shipment for missing hammers.",
    lines: [
      { sku: "TL-HAM-001", quantityShipped: 10, quantityReceived: 0, status: "pending" },
    ],
  });

  const orderB = await createOrder(assetIds, {
    orderNumber: "ORD-2024-002",
    siteName: "Harbor Bridge Retrofit",
    status: "confirmed",
    orderedAt: addDays(now, -4),
    lines: [
      { sku: "TL-SAW-003", quantity: 3 },
      { sku: "TL-GRN-008", quantity: 2 },
      { sku: "TL-VST-005", quantity: 12 },
    ],
  });

  await createDelivery(assetIds, {
    deliveryNumber: "DEL-2024-003",
    orderId: orderB.id,
    status: "in_transit",
    scheduledDate: addDays(now, 1),
    carrier: "FastFreight",
    notes: "Driver confirmed departure from depot.",
    lines: [
      { sku: "TL-SAW-003", quantityShipped: 3, quantityReceived: 0, status: "pending" },
      { sku: "TL-GRN-008", quantityShipped: 2, quantityReceived: 0, status: "pending" },
      { sku: "TL-VST-005", quantityShipped: 12, quantityReceived: 0, status: "pending" },
    ],
  });

  const orderC = await createOrder(assetIds, {
    orderNumber: "ORD-2024-003",
    siteName: "Northside School Extension",
    status: "delivered",
    orderedAt: addDays(now, -20),
    lines: [
      { sku: "TL-TPE-006", quantity: 15 },
      { sku: "TL-LVL-007", quantity: 6 },
      { sku: "TL-GLV-010", quantity: 20 },
    ],
  });

  await createDelivery(assetIds, {
    deliveryNumber: "DEL-2024-004",
    orderId: orderC.id,
    status: "delivered",
    scheduledDate: addDays(now, -12),
    deliveredAt: addDays(now, -12),
    carrier: "BuildTrans Logistics",
    lines: [
      { sku: "TL-TPE-006", quantityShipped: 15, quantityReceived: 15, status: "received" },
      { sku: "TL-LVL-007", quantityShipped: 6, quantityReceived: 6, status: "received" },
      {
        sku: "TL-GLV-010",
        quantityShipped: 20,
        quantityReceived: 18,
        status: "damaged",
        issueReason: "2 glove pairs rejected due to packaging damage.",
      },
    ],
  });

  const orderD = await createOrder(assetIds, {
    orderNumber: "ORD-2024-004",
    siteName: "Metro Parking Structure",
    status: "pending",
    orderedAt: addDays(now, -1),
    lines: [
      { sku: "TL-WBL-009", quantity: 5 },
      { sku: "TL-HAM-001", quantity: 6 },
    ],
  });

  await createDelivery(assetIds, {
    deliveryNumber: "DEL-2024-005",
    orderId: orderD.id,
    status: "scheduled",
    scheduledDate: addDays(now, 7),
    carrier: "BuildTrans Logistics",
    notes: "Initial shipment for Metro Parking Structure.",
    lines: [
      { sku: "TL-WBL-009", quantityShipped: 5, quantityReceived: 0, status: "pending" },
      { sku: "TL-HAM-001", quantityShipped: 6, quantityReceived: 0, status: "pending" },
    ],
  });

  await reindexKnowledgeBase();

  console.log("Construction logistics seed complete");
  console.log("Try asking Marion:");
  console.log('- "Why did I not receive hammers on order ORD-2024-001?"');
  console.log('- "When is the next delivery for Riverside Tower?"');
  console.log('- "What is the status of delivery DEL-2024-003?"');
}
