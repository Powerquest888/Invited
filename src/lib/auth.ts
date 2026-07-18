import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type SessionData, sessionOptions } from "./session";

/** Read (or create) the current host session in a Server Component or action. */
export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}

/**
 * Return the signed-in host's id, or redirect to /login when there is no
 * verified session. Server Functions are POST-reachable, so every mutation
 * must call this rather than trusting the Proxy alone.
 */
export async function requireHostId(): Promise<string> {
  const session = await getSession();
  if (!session.hostId) {
    redirect("/login");
  }
  return session.hostId;
}
