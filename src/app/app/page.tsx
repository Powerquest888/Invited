import { logout } from "@/app/login/actions";
import { getSession } from "@/lib/auth";

export default async function AppHome() {
  const session = await getSession();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome{session.hostName ? `, ${session.hostName}` : ""}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          You&apos;re signed in as a verified host. Your events will appear
          here.
        </p>
      </div>
      <form action={logout}>
        <button
          type="submit"
          className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium"
        >
          Log out
        </button>
      </form>
    </main>
  );
}
