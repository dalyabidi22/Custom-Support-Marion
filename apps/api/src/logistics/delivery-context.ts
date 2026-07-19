import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  assets,
  deliveries,
  deliveryLines,
  orders,
} from "../db/schema.js";

export type DeliveryContext = {
  delivery: typeof deliveries.$inferSelect;
  order: typeof orders.$inferSelect;
  items: {
    sku: string;
    name: string;
    quantityShipped: number;
    quantityReceived: number;
    status: string;
    issueReason: string | null;
  }[];
};

export async function loadDeliveryContext(
  deliveryNumber: string,
): Promise<DeliveryContext | null> {
  const [delivery] = await db
    .select()
    .from(deliveries)
    .where(eq(deliveries.deliveryNumber, deliveryNumber));

  if (!delivery) return null;

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, delivery.orderId));

  if (!order) return null;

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

  return { delivery, order, items };
}
