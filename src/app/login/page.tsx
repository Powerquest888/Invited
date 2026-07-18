"use client";

import { useActionState, useState } from "react";
import { type LoginActionState, requestCode, verifyCode } from "./actions";

const initialState: LoginActionState = { ok: false };

export default function LoginPage() {
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<"request" | "verify">("request");
  const [phone, setPhone] = useState("");

  const [reqState, reqAction, reqPending] = useActionState(
    requestCode,
    initialState,
  );
  const [verState, verAction, verPending] = useActionState(
    verifyCode,
    initialState,
  );

  // Adjust derived state during render when a new code has been sent
  // (React's recommended alternative to a setState-in-effect).
  const [seenReqState, setSeenReqState] = useState(reqState);
  if (reqState !== seenReqState) {
    setSeenReqState(reqState);
    if (reqState.ok && reqState.phone) {
      setPhone(reqState.phone);
      setPhase("verify");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Host sign in</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          We verify hosts by phone — no passwords.
        </p>
      </div>

      {phase === "request" ? (
        <form action={reqAction} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Your name
            <input
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-md border border-zinc-300 px-3 py-2 text-base"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Mobile number
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              placeholder="07700 900123"
              className="rounded-md border border-zinc-300 px-3 py-2 text-base"
            />
          </label>
          {reqState.error ? (
            <p role="alert" className="text-sm text-red-600">
              {reqState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={reqPending}
            className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900"
          >
            {reqPending ? "Sending…" : "Send code"}
          </button>
        </form>
      ) : (
        <form action={verAction} className="flex flex-col gap-4">
          <input type="hidden" name="name" value={name} />
          <input type="hidden" name="phone" value={phone} />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Enter the 6-digit code we sent to{" "}
            <span className="font-medium">{phone}</span>.
          </p>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Verification code
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              className="rounded-md border border-zinc-300 px-3 py-2 text-base tracking-widest"
            />
          </label>
          {verState.error ? (
            <p role="alert" className="text-sm text-red-600">
              {verState.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={verPending}
            className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60 dark:bg-white dark:text-zinc-900"
          >
            {verPending ? "Verifying…" : "Verify & continue"}
          </button>
          <button
            type="button"
            onClick={() => setPhase("request")}
            className="text-sm text-zinc-500 underline"
          >
            Use a different number
          </button>
        </form>
      )}
    </main>
  );
}
