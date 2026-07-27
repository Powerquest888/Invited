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
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-5 py-8">
      <div>
        <h1 className="font-serif text-[32px] font-semibold tracking-[-0.01em]">
          Host sign in
        </h1>
        <p className="text-ink-soft mt-1 text-sm">
          We verify hosts by phone — no passwords.
        </p>
      </div>

      {phase === "request" ? (
        <form action={reqAction} className="flex flex-col gap-4">
          <label className="field-label flex flex-col gap-1.5">
            Your name
            <input
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
            />
          </label>
          <label className="field-label flex flex-col gap-1.5">
            Mobile number
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              placeholder="07700 900123"
              className="field"
            />
          </label>
          {reqState.error ? (
            <p role="alert" className="text-red text-sm font-semibold">
              {reqState.error}
            </p>
          ) : null}
          <button type="submit" disabled={reqPending} className="btn">
            {reqPending ? "Sending…" : "Send code"}
          </button>
        </form>
      ) : (
        <form action={verAction} className="flex flex-col gap-4">
          <input type="hidden" name="name" value={name} />
          <input type="hidden" name="phone" value={phone} />
          <p className="text-ink-soft text-sm">
            Enter the 6-digit code we sent to{" "}
            <span className="text-ink font-medium">{phone}</span>.
          </p>
          <label className="field-label flex flex-col gap-1.5">
            Verification code
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              className="field tracking-widest"
            />
          </label>
          {verState.error ? (
            <p role="alert" className="text-red text-sm font-semibold">
              {verState.error}
            </p>
          ) : null}
          <button type="submit" disabled={verPending} className="btn">
            {verPending ? "Verifying…" : "Verify & continue"}
          </button>
          <button
            type="button"
            onClick={() => setPhase("request")}
            className="text-ink-soft text-sm underline"
          >
            Use a different number
          </button>
        </form>
      )}
    </main>
  );
}
