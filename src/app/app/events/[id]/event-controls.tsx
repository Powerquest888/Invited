"use client";

import { useActionState, useState } from "react";
import { type EventFormState, updateEventTimes } from "@/app/app/actions";

const inputClass =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
      className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700"
    >
      {copied ? "Copied!" : "Copy link"}
    </button>
  );
}

const initialState: EventFormState = {};

/** Datetime-local wants "YYYY-MM-DDTHH:mm" in local time. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function EditTimesForm({
  eventId,
  startsAt,
  rsvpDeadline,
}: {
  eventId: string;
  startsAt: string;
  rsvpDeadline: string;
}) {
  const [state, action, pending] = useActionState(
    updateEventTimes,
    initialState,
  );
  const [start, setStart] = useState(toLocalInput(startsAt));
  const [deadline, setDeadline] = useState(toLocalInput(rsvpDeadline));

  const clientError =
    start !== "" &&
    deadline !== "" &&
    new Date(deadline).getTime() >= new Date(start).getTime()
      ? "The RSVP deadline must be before the event start."
      : null;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="eventId" value={eventId} />
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Starts at</span>
        <input
          type="datetime-local"
          name="startsAt"
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">RSVP deadline</span>
        <input
          type="datetime-local"
          name="rsvpDeadline"
          required
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className={inputClass}
        />
        {clientError ? (
          <span role="alert" className="text-sm text-red-600">
            {clientError}
          </span>
        ) : null}
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || clientError !== null}
        className="w-fit rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
      >
        {pending ? "Saving…" : "Save timing"}
      </button>
    </form>
  );
}
