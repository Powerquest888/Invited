"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createEvent, type EventFormState } from "@/app/app/actions";

const initialState: EventFormState = {};

const labelClass = "field-label";
const inputClass = "field";

export default function NewEventPage() {
  const [state, action, pending] = useActionState(createEvent, initialState);
  const [startsAt, setStartsAt] = useState("");
  const [rsvpDeadline, setRsvpDeadline] = useState("");

  // Client-side mirror of the server rule (deadline strictly before start).
  const clientDeadlineError =
    startsAt !== "" &&
    rsvpDeadline !== "" &&
    new Date(rsvpDeadline).getTime() >= new Date(startsAt).getTime()
      ? "The RSVP deadline must be before the event start."
      : null;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-5 py-8">
      <div>
        <Link
          href="/app"
          className="text-ink-soft font-mono text-[12.5px] hover:underline"
        >
          ← Back to events
        </Link>
        <h1 className="mt-2 font-serif text-[32px] font-semibold tracking-[-0.01em]">
          New event
        </h1>
      </div>

      <form action={action} className="card flex flex-col gap-[18px] p-6">
        <label className="flex flex-col gap-1">
          <span className={labelClass}>Title</span>
          <input
            name="title"
            required
            className={inputClass}
            placeholder="Team dinner at Dishoom"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Location</span>
          <input
            name="location"
            className={inputClass}
            placeholder="Dishoom, Shoreditch"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Starts at</span>
          <input
            type="datetime-local"
            name="startsAt"
            required
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>RSVP deadline</span>
          <input
            type="datetime-local"
            name="rsvpDeadline"
            required
            value={rsvpDeadline}
            onChange={(e) => setRsvpDeadline(e.target.value)}
            className={inputClass}
          />
          {clientDeadlineError ? (
            <span role="alert" className="text-red text-sm font-semibold">
              {clientDeadlineError}
            </span>
          ) : null}
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Why this deadline matters</span>
          <textarea
            name="whyDeadline"
            required
            rows={3}
            className={inputClass}
            placeholder="I need final numbers to confirm the table booking."
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelClass}>Guest cap (optional)</span>
          <input
            type="number"
            name="guestCap"
            min={1}
            step={1}
            className={inputClass}
            placeholder="e.g. 12"
          />
        </label>

        {state.error ? (
          <p role="alert" className="text-red text-sm font-semibold">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || clientDeadlineError !== null}
          className="btn w-fit"
        >
          {pending ? "Creating…" : "Create event"}
        </button>
      </form>
    </main>
  );
}
