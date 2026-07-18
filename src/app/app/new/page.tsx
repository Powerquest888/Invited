"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createEvent, type EventFormState } from "@/app/app/actions";

const initialState: EventFormState = {};

const labelClass = "text-sm font-medium";
const inputClass =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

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
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-6">
      <div>
        <Link href="/app" className="text-sm text-zinc-500 hover:underline">
          ← Back to events
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          New event
        </h1>
      </div>

      <form action={action} className="flex flex-col gap-4">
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
            <span role="alert" className="text-sm text-red-600">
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
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || clientDeadlineError !== null}
          className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {pending ? "Creating…" : "Create event"}
        </button>
      </form>
    </main>
  );
}
