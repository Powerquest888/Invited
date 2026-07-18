import type { SessionOptions } from "iron-session";

export interface SessionData {
  hostId?: string;
  hostName?: string;
}

// Config only — safe to import from Edge middleware (no next/headers here).
export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET ?? "",
  cookieName: "invited_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  },
};
