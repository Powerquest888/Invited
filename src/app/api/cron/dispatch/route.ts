import { dispatchDueReminders } from "@/lib/reminder-runner";

/** Extract the presented cron secret from the request headers. */
function presentedSecret(req: Request): string | null {
  const header = req.headers.get("x-cron-secret");
  if (header) return header;

  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice("Bearer ".length);

  return null;
}

async function handle(req: Request): Promise<Response> {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return Response.json(
      { error: "CRON_SECRET is not configured" },
      { status: 500 },
    );
  }

  if (presentedSecret(req) !== expected) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = new URL(req.url).searchParams.get("dryRun") === "true";
  const result = await dispatchDueReminders({ dryRun });

  return Response.json(result);
}

export async function POST(req: Request) {
  return handle(req);
}

// Vercel Cron invokes endpoints with GET (and an Authorization: Bearer
// <CRON_SECRET> header), so we accept both verbs against the same handler.
export async function GET(req: Request) {
  return handle(req);
}
