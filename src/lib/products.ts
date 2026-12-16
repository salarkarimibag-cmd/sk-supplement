import type { ClientSession } from "mongoose";
import { cache } from "react";
import { connectToDatabase } from "@/lib/db";
import { ProductModel, type Product } from "@/models/Product";
import type { CatalogProduct } from "@/data/catalog";
import { formatProductName } from "@/lib/orderEmail";
import { packContentsError, packStock, type PackContentCandidate } from "@/lib/packs";
import { searchPattern } from "@/lib/searchText";
import { expandStockLines, type StockLine } from "@/lib/stock";
import { collapseGroups, type VariantProduct, type VariantSummary } from "@/lib/variants";

/** A product in a short list (home page, related products), one per flavor/size group. */
export type ListedProduct = CatalogProduct & { variantSummary?: VariantSummary };

/** What the header search's suggestions show of a product (see /api/products). */
export type SearchProduct = Pick<CatalogProduct, "id" | "name" | "imageUrl">;

function withInStock(product: Product): CatalogProduct {
  // .lean() skips schema defaults, so products saved before salesCount
  // existed come back without it until they're backfilled.
  return { ...product, salesCount: product.salesCount ?? 0, inStock: product.stock > 0 };
}

/**
 * Replaces each combo pack's stock with how many can really be sold (see
 * packStock), so everything that reads it from here, on the pages and at
 * checkout, treats a pack short of a product as short itself. Only costs a
 * query when `products` has a pack in it.
 */
export async function withPackStock<T extends Pick<Product, "stock" | "packProductIds">>(
  products: T[]
): Promise<T[]> {
  const ids = products.flatMap((product) => product.packProductIds ?? []);
  if (ids.length === 0) return products;
  const contents = await ProductModel.find(
    { id: { $in: [...new Set(ids)] } },
    { _id: 0, id: 1, stock: 1 }
  ).lean<Pick<Product, "id" | "stock">[]>();
  return products.map((product) => ({ ...product, stock: packStock(product, contents) }));
}

/**
 * Loads what packContentsError needs and runs it, for the admin's product
 * routes: why `packId` can't list `packProductIds`, or null when it can.
 * The caller must already be connected to the database.
 */
export async function checkPackContents(
  packId: string,
  packProductIds: string[]
): Promise<string | null> {
  if (packProductIds.length === 0) return null;
  const [found, listedBy] = await Promise.all([
    ProductModel.find(
      { id: { $in: packProductIds } },
      { _id: 0, id: 1, packProductIds: 1 }
    ).lean<PackContentCandidate[]>(),
    ProductModel.exists({ packProductIds: packId, id: { $ne: packId } }),
  ]);
  return packContentsError(packId, packProductIds, found, listedBy !== null);
}

async function toCatalog(products: Product[]): Promise<CatalogProduct[]> {
  return (await withPackStock(products)).map(withInStock);
}

export async function getAllProducts(): Promise<CatalogProduct[]> {
  await connectToDatabase();
  return toCatalog(await ProductModel.find().lean<Product[]>());
}

/** Every brand that at least one product has, alphabetically, for the site menu. */
export async function getAllBrands(): Promise<string[]> {
  await connectToDatabase();
  const brands = await ProductModel.distinct<string>("brand");
  return brands.filter(Boolean).sort((a, b) => a.localeCompare(b, "fa"));
}

type ProductSort = Record<string, 1 | -1>;

/**
 * The first `limit` cards of a sorted list of products, one per flavor/size
 * group, as collapseGroups would show them for the whole list.
 *
 * MongoDB does the grouping, so the list is never short however many
 * variants the top groups have: it sorts the matching products, keeps each
 * group's first one (an ungrouped product is a group of its own), and puts
 * those back in order. Then every member of the chosen groups is read, so
 * a card's flavor and size counts cover the whole group, not just the
 * members that happened to be near the top.
 */
async function firstCards(
  filter: Record<string, unknown>,
  sort: ProductSort,
  limit: number
): Promise<ListedProduct[]> {
  await connectToDatabase();
  const leaders = await ProductModel.aggregate<{ first: Product }>([
    { $match: filter },
    { $sort: sort },
    { $group: { _id: { $ifNull: ["$groupSlug", "$id"] }, first: { $first: "$$ROOT" } } },
    // $group doesn't keep the order, so sort again by the leaders' fields.
    { $sort: Object.fromEntries(Object.entries(sort).map(([field, dir]) => [`first.${field}`, dir])) },
    { $limit: limit },
  ]);
  const cards = leaders.map(({ first }) => first);

  const groupSlugs = cards.flatMap((product) => (product.groupSlug ? [product.groupSlug] : []));
  const otherMembers = groupSlugs.length
    ? await ProductModel.find({
        groupSlug: { $in: groupSlugs },
        id: { $nin: cards.map((product) => product.id) },
      }).lean<Product[]>()
    : [];

  // Leaders first, so each stays its group's card; the rest only add to the counts.
  return collapseGroups(await toCatalog([...cards, ...otherMembers]));
}

// A MongoDB ObjectId starts with its creation time, so sorting by `_id`
// descending lists the newest products first without a `createdAt` field.
export function getLatestProducts(limit: number): Promise<ListedProduct[]> {
  return firstCards({}, { _id: -1 }, limit);
}

// Ties (including products that haven't sold yet) fall back to newest first.
const bySalesThenNewest: ProductSort = { salesCount: -1, _id: -1 };

/** Only products that have actually sold; empty until the first paid order. */
export function getBestSellers(limit: number): Promise<ListedProduct[]> {
  return firstCards({ salesCount: { $gt: 0 } }, bySalesThenNewest, limit);
}

/**
 * Other products from the same category, leaving out the product's own
 * flavor/size group — those are already offered by its variant picker.
 */
export function getRelatedProducts(
  product: Pick<Product, "id" | "categorySlug" | "groupSlug">,
  limit: number
): Promise<ListedProduct[]> {
  return firstCards(
    {
      categorySlug: product.categorySlug,
      id: { $ne: product.id },
      // $ne also matches products that have no groupSlug at all.
      ...(product.groupSlug ? { groupSlug: { $ne: product.groupSlug } } : {}),
    },
    bySalesThenNewest,
    limit
  );
}

/**
 * A page of the admin's product list. Stock stays as saved, not as packStock
 * works it out: this is what the admin edits, and saving the worked-out number
 * would overwrite a pack's own limit.
 */
export async function getProductsPage(
  page: number,
  pageSize: number
): Promise<{ products: CatalogProduct[]; currentPage: number; totalPages: number }> {
  await connectToDatabase();

  const totalCount = await ProductModel.countDocuments();
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);

  const products = await ProductModel.find()
    .sort({ name: 1 })
    .skip((currentPage - 1) * pageSize)
    .limit(pageSize)
    .lean<Product[]>();

  return { products: products.map(withInStock), currentPage, totalPages };
}

export async function getProductsByCategory(categorySlug: string): Promise<CatalogProduct[]> {
  await connectToDatabase();
  return toCatalog(await ProductModel.find({ categorySlug }).lean<Product[]>());
}

/** Every product in a flavor/size group, the given one included. */
export async function getProductGroup(groupSlug: string): Promise<VariantProduct[]> {
  await connectToDatabase();
  const products = await ProductModel.find(
    { groupSlug },
    { _id: 0, id: 1, flavor: 1, size: 1, stock: 1, imageUrl: 1 }
  ).lean<Pick<Product, "id" | "flavor" | "size" | "stock" | "imageUrl">[]>();
  return products.map(({ stock, ...product }) => ({ ...product, inStock: stock > 0 }));
}

/** What a combo pack shows of each product in it. */
export type PackProduct = Pick<Product, "id" | "name" | "price" | "flavor" | "size">;

/** The products of some combo packs, from one query; a deleted one is left out. */
export async function getPackProducts(productIds: string[]): Promise<PackProduct[]> {
  if (productIds.length === 0) return [];
  await connectToDatabase();
  return ProductModel.find(
    { id: { $in: [...new Set(productIds)] } },
    { _id: 0, id: 1, name: 1, price: 1, flavor: 1, size: 1 }
  ).lean<PackProduct[]>();
}

// Wrapped in React's cache(): the product page asks for its product twice
// while rendering, in generateMetadata (for the title) and in the page, and
// this way it's one query. The memo lasts for that one server render only.
export const getProductById = cache(async (id: string): Promise<CatalogProduct | null> => {
  await connectToDatabase();
  const product = await ProductModel.findOne({ id }).lean<Product | null>();
  return product ? (await toCatalog([product]))[0] : null;
});

/**
 * The names to show for these products on an order, with flavor and size
 * («Whey (شکلاتی، ۲kg)», as in the order emails), from one query for all of
 * them instead of one per order line. A deleted product is missing from the
 * map, so callers choose its fallback.
 */
export async function getProductNames(productIds: string[]): Promise<Map<string, string>> {
  await connectToDatabase();
  const products = await ProductModel.find(
    { id: { $in: [...new Set(productIds)] } },
    { _id: 0, id: 1, name: 1, flavor: 1, size: 1 }
  ).lean<Pick<Product, "id" | "name" | "flavor" | "size">[]>();
  return new Map(products.map((product) => [product.id, formatProductName(product)]));
}

// Long enough for any real product name; anything longer is cut, so a huge
// query string can't make every search scan do extra work.
const MAX_SEARCH_LENGTH = 100;

export async function searchProducts(query: string): Promise<CatalogProduct[]> {
  await connectToDatabase();
  // Matched as literal text (escaped, not run as a regex), and found however
  // it was typed: Arabic ي/ك, a space for a half-space, Persian digits (see
  // searchPattern), the same way the header search's suggestions match.
  const pattern = searchPattern(query.slice(0, MAX_SEARCH_LENGTH));
  const products = await ProductModel.find({ name: { $regex: pattern, $options: "i" } }).lean<
    Product[]
  >();
  return toCatalog(products);
}

/**
 * Adds `perUnit.stock * quantity` to each product's stock and
 * `perUnit.salesCount * quantity` to its sales count, in one round trip.
 * `$inc` is applied by MongoDB itself, so two orders changing the same
 * product at the same moment can't overwrite each other's change the way a
 * read-then-write in JS could. A combo pack's line also moves the products
 * inside it (see expandStockLines), here and in reserveStock, the two places
 * every stock change goes through. With `session`, the change is part of that
 * transaction (see withTransaction).
 */
async function adjustStock(
  items: StockLine[],
  perUnit: { stock: -1 | 0 | 1; salesCount: -1 | 0 | 1 },
  session?: ClientSession
): Promise<void> {
  // bulkWrite rejects an empty list.
  if (items.length === 0) return;
  await connectToDatabase();
  await ProductModel.bulkWrite(
    expandStockLines(items).map((item) => ({
      updateOne: {
        filter: { id: item.productId },
        update: {
          $inc: {
            stock: perUnit.stock * item.quantity,
            salesCount: perUnit.salesCount * item.quantity,
          },
        },
      },
    })),
    { session }
  );
}

/**
 * Takes a new order's quantities out of stock, but only while every product
 * still has enough: each line is one conditional update (stock ≥ quantity),
 * so when two buyers ask for the last unit at once, MongoDB lets exactly one
 * of them have it. If a line falls short, or the database fails part way
 * through, the lines already taken are put back. Returns the id of the
 * product that fell short, or null when all were reserved. Not counted as
 * sold until the order is paid (see recordSale).
 */
export async function reserveStock(items: StockLine[]): Promise<string | null> {
  await connectToDatabase();
  const reserved: StockLine[] = [];
  let shortProductId: string | null = null;

  try {
    for (const item of expandStockLines(items)) {
      const result = await ProductModel.updateOne(
        { id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (result.modifiedCount !== 1) {
        shortProductId = item.productId;
        break;
      }
      reserved.push(item);
    }
  } catch (error) {
    // The caller only learns of the reservation once this returns, so
    // nothing else can give these lines back. The line that threw isn't in
    // `reserved`: whether its update landed is unknown, and putting back
    // stock that was never taken would oversell.
    await releaseUnsavedReservation(reserved);
    throw error;
  }

  // Outside the try, so a failure here can't reach the catch above and
  // give the same lines back twice.
  if (shortProductId !== null) await releaseStock(reserved);
  return shortProductId;
}

/** Gives back stock reserved by an order that was never paid. */
export function releaseStock(items: StockLine[], session?: ClientSession): Promise<void> {
  return adjustStock(items, { stock: 1, salesCount: 0 }, session);
}

/**
 * Gives back a reservation whose order was never saved, on the way out of a
 * request that already failed or is about to report its own error. Never
 * throws: a failure is logged with the lines, so the stock can be corrected
 * by hand, and the request's own error stays the one it reports.
 */
export async function releaseUnsavedReservation(items: StockLine[]): Promise<void> {
  try {
    await releaseStock(items);
  } catch (releaseError) {
    console.error("Could not give back stock after a failed reservation:", items, releaseError);
  }
}

/** Counts a paid order's reserved quantities as sold; their stock was already taken. */
export function recordSale(items: StockLine[], session?: ClientSession): Promise<void> {
  return adjustStock(items, { stock: 0, salesCount: 1 }, session);
}

/**
 * Takes a paid order's quantities out of stock and counts them as sold, for
 * an order that had no reservation (see onOrderPaid).
 *
 * It's deliberately unconditional: by the time this runs the buyer has
 * already paid, so the sale stands even if stock ran out meanwhile. Stock
 * then goes negative, which shows the admin which products were oversold.
 */
export function decrementStock(items: StockLine[], session?: ClientSession): Promise<void> {
  return adjustStock(items, { stock: -1, salesCount: 1 }, session);
}

/**
 * The names of those products whose stock has gone below zero: more units
 * were paid for than exist, because a late payment took stock that had
 * already been sold on (see onOrderPaid).
 */
export async function findOversold(productIds: string[], session?: ClientSession): Promise<string[]> {
  await connectToDatabase();
  const oversold = await ProductModel.find(
    { id: { $in: productIds }, stock: { $lt: 0 } },
    { id: 1 },
    { session }
  ).lean<{ id: string }[]>();
  if (oversold.length === 0) return [];
  return [...(await getProductNames(oversold.map((product) => product.id))).values()];
}

/** Puts a cancelled order's quantities back in stock and takes them off the sales count. */
export function restoreStock(items: StockLine[], session?: ClientSession): Promise<void> {
  return adjustStock(items, { stock: 1, salesCount: -1 }, session);
}

/**
 * Takes a returned order's quantities off the sales count without putting
 * them back in stock: the units came back opened or damaged and can't be
 * sold again.
 */
export function unrecordSale(items: StockLine[], session?: ClientSession): Promise<void> {
  return adjustStock(items, { stock: 0, salesCount: -1 }, session);
}
