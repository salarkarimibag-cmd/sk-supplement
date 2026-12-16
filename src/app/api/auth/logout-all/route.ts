import { clearSessionCookie, getSessionUser, revokeAllSessions } from "@/lib/auth";

// "Sign out of every device": voids every session of the logged-in user,
// on any browser, this one included (e.g. after using a shared computer, or
// if a session cookie may have been stolen).
export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ message: "ابتدا وارد حساب خود شوید." }, { status: 401 });
  }

  await revokeAllSessions(user.id);
  await clearSessionCookie();
  return Response.json({ ok: true });
}
