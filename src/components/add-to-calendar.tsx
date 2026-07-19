export interface CalendarLinks {
  ics: string;
  google: string;
  outlook: string;
}

const linkClass =
  "rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900";

export function AddToCalendar({ links }: { links: CalendarLinks }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Add to calendar</p>
      <div className="flex flex-wrap gap-2">
        <a href={links.ics} download className={linkClass}>
          Apple / .ics
        </a>
        <a
          href={links.google}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Google
        </a>
        <a
          href={links.outlook}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Outlook
        </a>
      </div>
    </div>
  );
}
