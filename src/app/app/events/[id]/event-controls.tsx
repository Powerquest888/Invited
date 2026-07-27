"use client";

import { useActionState, useState } from "react";
import {
  addManualGuest,
  cancelEvent,
  type EventFormState,
  nudgeNonResponders,
  updateEventTimes,
} from "@/app/app/actions";

const inputClass = "field";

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
      className="btn btn-ghost !px-4 !py-2 !text-sm"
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
      className="btn btn-ghost w-fit !px-4 !py-2 !text-sm"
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
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="field-label">Name</span>
        <input name="guestName" required className={inputClass} />
      </label>
      <label className="flex flex-1 flex-col gap-1.5">
        <span className="field-label">Mobile number</span>
        <input name="guestPhone" required className={inputClass} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="btn btn-ghost !px-4 !py-2 !text-sm"
      >
        {pending ? "Adding…" : "Add guest"}
      </button>
      {state.error ? (
        <p role="alert" className="text-red text-sm font-semibold sm:w-full">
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
        className="btn btn-ghost w-fit !px-4 !py-2 !text-sm"
      >
        {pending ? "Queuing…" : "Nudge non-responders now"}
      </button>
      {disabled && hint ? (
        <p className="text-ink-soft text-xs">{hint}</p>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-red text-sm font-semibold">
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
      <button type="submit" className="btn btn-danger !px-4 !py-2 !text-sm">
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
        <p role="alert" className="text-red text-sm font-semibold">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || clientError !== null}
        className="btn btn-ghost w-fit !px-4 !py-2 !text-sm"
      >
        {pending ? "Saving…" : "Save timing"}
      </button>
    </form>
  );
}
