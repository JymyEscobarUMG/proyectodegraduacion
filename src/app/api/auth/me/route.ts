import { readSessionCookie, verifySession } from '@/lib/auth';

export async function GET() {
  const tok = readSessionCookie();
  if (!tok) return Response.json({ user: null });
  try {
    const payload = await verifySession(tok);
    return Response.json({ user: payload });
  } catch {
    return Response.json({ user: null });
  }
}
