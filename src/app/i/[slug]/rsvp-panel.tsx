"use client";

import { RsvpStatus } from "@prisma/client";
import { useActionState, useState } from "react";
import {
  AddToCalendar,
  type CalendarLinks,
} from "@/components/add-to-calendar";
import { type RsvpActionState, submitRsvp } from "./actions";

const initialState: RsvpActionState = { ok: false };

const OPTIONS: {
  value: RsvpStatus;
  label: string;
  glyph: string;
  selected: string;
}[] = [
  {
    value: RsvpStatus.GOING,
    label: "I'm in",
    glyph: "✓",
    selected: "border-green bg-green-soft",
  },
  {
    value: RsvpStatus.MAYBE,
    label: "Maybe",
    glyph: "?",
    selected: "border-amber bg-amber-soft",
  },
  {
    value: RsvpStatus.DECLINED,
    label: "Can't make it",
    glyph: "✕",
    selected: "border-red bg-red-soft",
  },
];

export function RsvpPanel({
  slug,
  isFull,
  calendar,
}: {
  slug: string;
  isFull: boolean;
  calendar: CalendarLinks;
}) {
  const [state, action, pending] = useActionState(submitRsvp, initialState);
  const [choice, setChoice] = useState<RsvpStatus | null>(null);

  if (state.ok && state.status) {
    return (
      <Confirmation
        status={state.status}
        name={state.guestName}
        calendar={calendar}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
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
              "border-line bg-card text-ink flex w-full items-center justify-between rounded-[12px] border-[1.5px] px-[18px] py-4 text-base font-semibold transition-colors",
              disabled ? "cursor-not-allowed opacity-50" : "hover:border-ink",
              selected ? opt.selected : "",
            ].join(" ")}
          >
            <span>{opt.label}</span>
            <span aria-hidden="true">{opt.glyph}</span>
          </button>
        );
      })}

      {isFull ? (
        <p className="text-amber text-center text-sm font-semibold">
          Event is full — you can still reply Maybe or Can&apos;t make it.
        </p>
      ) : null}

      {choice ? (
        <form action={action} className="mt-1.5 flex flex-col gap-3">
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="status" value={choice} />
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Your name</span>
            <input
              name="name"
              required
              autoComplete="name"
              className="field"
              placeholder="Alex Taylor"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Mobile number</span>
            <input
              name="phone"
              required
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              className="field"
              placeholder="07700 900123"
            />
          </label>
          {state.error ? (
            <p role="alert" className="text-red text-sm font-semibold">
              {state.error}
            </p>
          ) : null}
          <button type="submit" disabled={pending} className="btn">
            {pending ? "Sending…" : "Send my reply"}
          </button>
        </form>
      ) : (
        <p className="text-ink-soft mt-1 text-center text-[12.5px]">
          Choose a response to continue — no account needed, just your name.
        </p>
      )}

      {state.error && !choice ? (
        <p role="alert" className="text-red text-center text-sm font-semibold">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}

function Confirmation({
  status,
  name,
  calendar,
}: {
  status: RsvpStatus;
  name?: string;
  calendar: CalendarLinks;
}) {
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
        <h2
          className={`font-serif text-[22px] font-semibold ${
            status === RsvpStatus.GOING ? "text-green" : "text-ink"
          }`}
        >
          {headline}
        </h2>
        {name ? (
          <p className="text-ink-soft mt-1 text-sm">
            Reply saved for {name}. You can reopen this link anytime to change
            it.
          </p>
        ) : null}
      </div>

      {positive ? (
        <>
          <AddToCalendar links={calendar} />
          <p className="text-ink-soft font-mono text-xs">
            Reminders set: 1 day and 30 minutes before the event.
          </p>
        </>
      ) : null}
    </div>
  );
}
