import { connectToDatabase } from "@/lib/db";
import { ProductModel } from "@/models/Product";
import { ReviewModel } from "@/models/Review";
import { getClientIp, getOrSetDeviceId, isRateLimited } from "@/lib/rateLimit";
import { getSessionUser } from "@/lib/auth";
import { containsBannedWord } from "@/lib/bannedWords";
import { getProductReviewsPage, hasPurchased, PRODUCT_REVIEWS_PAGE_SIZE } from "@/lib/reviews";
import { reviewSchema } from "@/lib/publicForms";

const RATE_LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_MAX = 3;

// One page of a product's approved reviews, for the product page after the
// first (see ProductReviewList).
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  if (!productId) {
    return Response.json({ message: "محصول نامعتبر است." }, { status: 400 });
  }

  // trunc: a fractional page would make the database reject the skip.
  const page = Math.trunc(Number(searchParams.get("page"))) || 1;
  return Response.json(await getProductReviewsPage(productId, page, PRODUCT_REVIEWS_PAGE_SIZE));
}

export async function POST(request: Request) {
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const badProduct = parsed.error.issues.some((issue) => issue.path[0] === "productId");
    return Response.json(
      {
        message: badProduct
          ? "محصول نامعتبر است."
          : "نام، امتیاز (بین ۱ تا ۵) و متن نظر الزامی هستند.",
      },
      { status: 400 }
    );
  }
  const { name, rating, comment, productId } = parsed.data;

  if (containsBannedWord(name) || containsBannedWord(comment)) {
    return Response.json(
      { message: "متن نظر شامل کلمات نامناسب است. لطفاً آن را ویرایش کنید." },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const deviceId = await getOrSetDeviceId();

  await connectToDatabase();

  if (productId !== undefined && !(await ProductModel.exists({ id: productId }))) {
    return Response.json({ message: "محصول پیدا نشد." }, { status: 404 });
  }

  const limited = await isRateLimited(ReviewModel, {
    ip,
    deviceId,
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
  });

  if (limited) {
    return Response.json(
      { message: "شما به تازگی نظر ثبت کرده‌اید. لطفاً بعداً دوباره تلاش کنید." },
      { status: 429 }
    );
  }

  const user = await getSessionUser();
  const verifiedPurchase =
    user !== null && productId !== undefined && (await hasPurchased(user.id, productId));

  await ReviewModel.create({
    productId,
    userId: user?.id,
    verifiedPurchase,
    name,
    rating,
    comment,
    approved: false,
    ip,
    deviceId,
  });

  return Response.json({
    message: "نظر شما با موفقیت ثبت شد و پس از تایید مدیر نمایش داده می‌شود.",
  });
}
