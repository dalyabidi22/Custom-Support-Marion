import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  assets,
  deliveries,
  deliveryLines,
  orderLines,
  orders,
} from "../db/schema.js";

export type OrderContext = {
  order: typeof orders.$inferSelect;
  lines: {
    sku: string;
    name: string;
    category: string;
    quantityOrdered: number;
  }[];
  deliveryDetails: {
    delivery: typeof deliveries.$inferSelect;
    items: {
      sku: string;
      name: string;
      quantityShipped: number;
      quantityReceived: number;
      status: string;
      issueReason: string | null;
    }[];
  }[];
};

export async function loadOrderContext(orderNumber: string): Promise<OrderContext | null> {
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber));
  if (!order) return null;

  const lines = await db
    .select({
      sku: assets.sku,
      name: assets.name,
      category: assets.category,
      quantityOrdered: orderLines.quantityOrdered,
    })
    .from(orderLines)
    .innerJoin(assets, eq(orderLines.assetId, assets.id))
    .where(eq(orderLines.orderId, order.id));

  const orderDeliveries = await db
    .select()
    .from(deliveries)
    .where(eq(deliveries.orderId, order.id));

  const deliveryDetails = [];
  for (const delivery of orderDeliveries) {
    const items = await db
      .select({
        sku: assets.sku,
        name: assets.name,
        quantityShipped: deliveryLines.quantityShipped,
        quantityReceived: deliveryLines.quantityReceived,
        status: deliveryLines.status,
        issueReason: deliveryLines.issueReason,
      })
      .from(deliveryLines)
      .innerJoin(assets, eq(deliveryLines.assetId, assets.id))
      .where(eq(deliveryLines.deliveryId, delivery.id));

    deliveryDetails.push({ delivery, items });
  }

  return { order, lines, deliveryDetails };
}
