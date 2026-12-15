import { connectToDatabase } from "@/lib/db";
import { ReviewModel } from "@/models/Review";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  await connectToDatabase();
  const reviews = await ReviewModel.find().sort({ createdAt: -1 });
  return Response.json(reviews);
}
