"use client";

import { useActionState, useState } from "react";
import {
  addManualGuest,
  cancelEvent,
  type EventFormState,
  nudgeNonResponders,
  updateEventTimes,
} from "@/app/app/actions";

const inputClass =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

function useCopy(text: string): [boolean, () => void] {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => setCopied(false),
    );
  };
  return [copied, copy];
}

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, copy] = useCopy(url);
  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700"
    >
      {copied ? "Copied!" : "Copy link"}
    </button>
  );
}

export function CopySummaryButton({ summary }: { summary: string }) {
  const [copied, copy] = useCopy(summary);
  return (
    <button
      type="button"
      onClick={copy}
      className="w-fit rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700"
    >
      {copied ? "Copied!" : "Copy guest list"}
    </button>
  );
}

const initialFormState: EventFormState = {};

export function AddGuestForm({ eventId }: { eventId: string }) {
  const [state, action, pending] = useActionState(
    addManualGuest,
    initialFormState,
  );

  return (
    <form
      action={action}
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
    >
      <input type="hidden" name="eventId" value={eventId} />
      <label className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-medium">Name</span>
        <input name="guestName" required className={inputClass} />
      </label>
      <label className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-medium">Mobile number</span>
        <input name="guestPhone" required className={inputClass} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
      >
        {pending ? "Adding…" : "Add guest"}
      </button>
      {state.error ? (
        <p role="alert" className="text-sm text-red-600 sm:w-full">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function NudgeButton({
  eventId,
  disabled,
  hint,
}: {
  eventId: string;
  disabled: boolean;
  hint: string | null;
}) {
  const [state, action, pending] = useActionState(
    nudgeNonResponders,
    initialFormState,
  );

  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="eventId" value={eventId} />
      <button
        type="submit"
        disabled={pending || disabled}
        className="w-fit rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium disabled:opacity-50 dark:border-zinc-700"
      >
        {pending ? "Queuing…" : "Nudge non-responders now"}
      </button>
      {disabled && hint ? (
        <p className="text-xs text-zinc-500">{hint}</p>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

export function CancelEventButton({ eventId }: { eventId: string }) {
  return (
    <form
      action={cancelEvent}
      onSubmit={(e) => {
        if (
          !confirm(
            "Cancel this event? Going guests will be texted that it's off.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="eventId" value={eventId} />
      <button
        type="submit"
        className="rounded-full border border-red-300 px-4 py-2 text-sm font-medium text-red-700 dark:border-red-800 dark:text-red-400"
      >
        Cancel event
      </button>
    </form>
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
