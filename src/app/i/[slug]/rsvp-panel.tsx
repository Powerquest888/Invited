"use client";

import { RsvpStatus } from "@prisma/client";
import { useActionState, useState } from "react";
import { type RsvpActionState, submitRsvp } from "./actions";

const initialState: RsvpActionState = { ok: false };

const OPTIONS: { value: RsvpStatus; label: string }[] = [
  { value: RsvpStatus.GOING, label: "I'm in" },
  { value: RsvpStatus.MAYBE, label: "Maybe" },
  { value: RsvpStatus.DECLINED, label: "Can't make it" },
];

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-4 py-3 text-base dark:border-zinc-700 dark:bg-zinc-900";

export function RsvpPanel({ slug, isFull }: { slug: string; isFull: boolean }) {
  const [state, action, pending] = useActionState(submitRsvp, initialState);
  const [choice, setChoice] = useState<RsvpStatus | null>(null);

  if (state.ok && state.status) {
    return <Confirmation status={state.status} name={state.guestName} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {OPTIONS.map((opt) => {
          const disabled = opt.value === RsvpStatus.GOING && isFull;
          const selected = choice === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => setChoice(opt.value)}
              aria-pressed={selected}
              className={[
                "rounded-full border px-4 py-3 text-base font-medium transition-colors",
                selected
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                  : "border-zinc-300 dark:border-zinc-700",
                disabled ? "cursor-not-allowed opacity-50" : "",
              ].join(" ")}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {isFull ? (
        <p className="text-center text-sm font-medium text-amber-700 dark:text-amber-400">
          Event is full — you can still reply Maybe or Can&apos;t make it.
        </p>
      ) : null}

      {choice ? (
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="status" value={choice} />
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Your name</span>
            <input
              name="name"
              required
              autoComplete="name"
              className={inputClass}
              placeholder="Alex Taylor"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Mobile number</span>
            <input
              name="phone"
              required
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              className={inputClass}
              placeholder="07700 900123"
            />
          </label>
          {state.error ? (
            <p role="alert" className="text-sm text-red-600">
              {state.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-zinc-900 px-5 py-3 text-base font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {pending ? "Sending…" : "Send my reply"}
          </button>
        </form>
      ) : (
        <p className="text-center text-sm text-zinc-500">
          Choose a response to continue. No account needed.
        </p>
      )}

      {state.error && !choice ? (
        <p role="alert" className="text-center text-sm text-red-600">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}

function Confirmation({ status, name }: { status: RsvpStatus; name?: string }) {
  const positive = status === RsvpStatus.GOING || status === RsvpStatus.MAYBE;

  const headline =
    status === RsvpStatus.GOING
      ? "You're in!"
      : status === RsvpStatus.MAYBE
        ? "Marked as Maybe"
        : "Thanks for letting us know";

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div>
        <h2 className="text-xl font-semibold">{headline}</h2>
        {name ? (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Reply saved for {name}. You can reopen this link anytime to change
            it.
          </p>
        ) : null}
      </div>

      {positive ? (
        <>
          <button
            type="button"
            disabled
            title="Coming soon"
            className="cursor-not-allowed rounded-full border border-zinc-300 px-5 py-3 text-base font-medium opacity-60 dark:border-zinc-700"
          >
            Add to calendar
          </button>
          <p className="text-sm text-zinc-500">
            We&apos;ll text you a reminder 1 day and 30 minutes before the
            event.
          </p>
        </>
      ) : null}
    </div>
  );
}
