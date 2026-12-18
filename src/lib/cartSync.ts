import { z } from "zod";
import type { CartItem } from "@/context/CartContext";
import { capQuantity } from "@/lib/stock";

// One saved cart line. localStorage is whatever an older version of the
// site, another script or a hand edit left there, so it is checked before
// prices are added up: a line missing its price would make the total NaN.
const savedCartLineSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  price: z.number().nonnegative(),
  imageUrl: z.string(),
  quantity: z.number().int().positive(),
  stock: z.number().int().optional(),
});

/**
 * The usable lines of a cart read back from localStorage: anything that
 * isn't a list gives an empty cart, and a line that doesn't look like a cart
 * line is dropped (the rest are kept). Checkout reprices whatever remains.
 */
export function parseSavedCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((line) => {
    const parsed = savedCartLineSchema.safeParse(line);
    return parsed.success ? [parsed.data] : [];
  });
}

/** A product as the catalog has it now: what a cart line shows and charges. */
export interface CartCatalogEntry {
  id: string;
  name: string;
  price: number;
  imageUrl: string;
  stock: number;
}

export interface CartSyncResult {
  items: CartItem[];
  /** A price is different from the one saved in the cart. */
  pricesChanged: boolean;
  /** A line was removed (deleted or sold out) or cut down to what one order may have (see orderLimit). */
  quantitiesChanged: boolean;
}

/**
 * Brings a saved cart up to date with the catalog. The cart lives in
 * localStorage, so its prices and stock are whatever they were when each
 * product was added; checkout must show (and the buyer transfer) what the
 * server will actually charge, for quantities it will actually accept.
 * Products that were deleted or sold out are dropped, and quantities above
 * the stock are lowered to it. The two flags tell the buyer what moved.
 */
export function syncCartItems(items: CartItem[], catalog: CartCatalogEntry[]): CartSyncResult {
  const catalogById = new Map(catalog.map((product) => [product.id, product]));
  let pricesChanged = false;
  let quantitiesChanged = false;
  const synced: CartItem[] = [];

  for (const item of items) {
    const product = catalogById.get(item.id);
    if (!product || product.stock <= 0) {
      quantitiesChanged = true;
      continue;
    }
    if (product.price !== item.price) pricesChanged = true;
    const quantity = capQuantity(item.quantity, product.stock);
    if (quantity !== item.quantity) quantitiesChanged = true;
    synced.push({
      ...item,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      quantity,
    });
  }

  return { items: synced, pricesChanged, quantitiesChanged };
}
