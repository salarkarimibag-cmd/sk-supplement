import { isValidObjectId } from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ContactMessageModel } from "@/models/ContactMessage";
import { requireAdminApi } from "@/lib/auth";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminApi();
  if (admin instanceof Response) return admin;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return Response.json({ message: "پیام پیدا نشد." }, { status: 404 });
  }

  await connectToDatabase();
  const message = await ContactMessageModel.findByIdAndDelete(id);

  if (!message) {
    return Response.json({ message: "پیام پیدا نشد." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
