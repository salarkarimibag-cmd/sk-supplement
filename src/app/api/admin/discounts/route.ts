import { connectToDatabase } from "@/lib/db";
import { DiscountCodeModel } from "@/models/DiscountCode";
import { requireAdminApi } from "@/lib/auth";
import { DUPLICATE_CODE_MESSAGE, discountInputSchema } from "@/lib/discounts";
import { isDuplicateKeyError } from "@/lib/mongoErrors";
import { revalidateHome } from "@/lib/revalidate";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  await connectToDatabase();
  const codes = await DiscountCodeModel.find().sort({ createdAt: -1 });
  return Response.json(codes);
}

export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  const parsed = discountInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "اطلاعات کد تخفیف نامعتبر است.";
    return Response.json({ message }, { status: 400 });
  }
  const input = parsed.data;

  await connectToDatabase();

  const existing = await DiscountCodeModel.findOne({ code: input.code });
  if (existing) {
    return Response.json({ message: DUPLICATE_CODE_MESSAGE }, { status: 409 });
  }

  let discount;
  try {
    discount = await DiscountCodeModel.create({
      ...input,
      expiresAt: input.expiresAt ?? undefined,
      maxUses: input.maxUses ?? undefined,
      minSubtotal: input.minSubtotal ?? undefined,
    });
  } catch (error) {
    // Two saves of the same code at once can both pass the check above; the
    // unique index on `code` rejects the second one here.
    if (isDuplicateKeyError(error)) {
      return Response.json({ message: DUPLICATE_CODE_MESSAGE }, { status: 409 });
    }
    throw error;
  }

  revalidateHome();
  return Response.json(discount, { status: 201 });
}
