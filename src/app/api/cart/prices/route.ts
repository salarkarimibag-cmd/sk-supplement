import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import type { CartCatalogEntry } from "@/lib/cartSync";
import { releaseExpiredReservations } from "@/lib/orderLifecycle";
import { PRODUCT_ID_MAX_LENGTH } from "@/lib/productInput";
import { withPackStock } from "@/lib/products";
import { shopperStock } from "@/lib/stock";
import { ProductModel, type Product } from "@/models/Product";

// z.string() items, so a JSON object such as {"$ne": null} is rejected here
// instead of reaching the query as an operator. Same 50-line limit as an order.
const cartPricesSchema = z.object({
  productIds: z.array(z.string().min(1).max(PRODUCT_ID_MAX_LENGTH)).min(1).max(50),
});

// The current name, price, photo and stock of the products in a cart, so
// checkout can replace what the browser saved with what the order will
// actually be charged and allowed (see syncCartItems). Stock is capped like
// on the shop's pages (shopperStock): anyone can call this with any product
// id. The order routes still price and stock-check every order themselves.
export async function POST(request: Request) {
  const parsed = cartPricesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ message: "سبد خرید نامعتبر است." }, { status: 400 });
  }

  await connectToDatabase();
  // Stock held by payments abandoned at the gateway is free again, so a
  // buyer isn't told a product sold out when it didn't.
  await releaseExpiredReservations();
  const products = await ProductModel.find(
    { id: { $in: parsed.data.productIds } },
    { _id: 0, id: 1, name: 1, price: 1, imageUrl: 1, stock: 1, packProductIds: 1 }
  ).lean<(CartCatalogEntry & Pick<Product, "packProductIds">)[]>();

  const withStock = await withPackStock(products);
  return Response.json({
    products: withStock.map(({ id, name, price, imageUrl, stock }) => ({
      id,
      name,
      price,
      imageUrl,
      stock: shopperStock(stock),
    })),
  });
}
