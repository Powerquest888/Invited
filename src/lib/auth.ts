import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { type SessionData, sessionOptions } from "./session";

/** Read (or create) the current host session in a Server Component or action. */
export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
