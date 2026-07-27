import { getIronSession } from "iron-session";
import { type NextRequest, NextResponse } from "next/server";
import { type SessionData, sessionOptions } from "@/lib/session";

// Next.js 16: Middleware is now "Proxy" (runs on the Node.js runtime).
// Optimistic auth check — the Server Components under /app also read the
// session directly, so this is a pre-filter, not the only line of defense.
export default async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(
    request,
    response,
    sessionOptions,
  );

  if (!session.hostId) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/app", "/app/:path*"],
};
