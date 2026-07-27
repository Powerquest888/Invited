export interface CalendarLinks {
  ics: string;
  google: string;
  outlook: string;
}

const linkClass = "btn btn-ghost !px-4 !py-2 !text-sm !font-semibold";

export function AddToCalendar({ links }: { links: CalendarLinks }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="field-label">Add to calendar</p>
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
