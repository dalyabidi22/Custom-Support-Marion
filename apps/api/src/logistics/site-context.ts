import { ilike } from "drizzle-orm";
import { db } from "../db/client.js";
import { orders } from "../db/schema.js";
import { loadOrderContext, type OrderContext } from "./order-context.js";

export type SiteContext = {
  siteName: string;
  orders: OrderContext[];
};

export async function findSiteNameInMessage(message: string): Promise<string | null> {
  const siteRows = await db
    .selectDistinct({ siteName: orders.siteName })
    .from(orders);

  const lower = message.toLowerCase();
  const matches = siteRows
    .map((row) => row.siteName)
    .filter((siteName) => lower.includes(siteName.toLowerCase()))
    .sort((a, b) => b.length - a.length);

  return matches[0] ?? null;
}

export async function loadSiteContext(siteName: string): Promise<SiteContext | null> {
  const siteOrders = await db
    .select({ orderNumber: orders.orderNumber })
    .from(orders)
    .where(ilike(orders.siteName, siteName));

  if (siteOrders.length === 0) return null;

  const orderContexts = [];
  for (const row of siteOrders) {
    const context = await loadOrderContext(row.orderNumber);
    if (context) orderContexts.push(context);
  }

  if (orderContexts.length === 0) return null;

  return {
    siteName: orderContexts[0]!.order.siteName,
    orders: orderContexts,
  };
}
