// Public invitation route — never requires a host session (see middleware).
// The full guest RSVP experience is built in a later task; this is a stub.
export default async function InvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-2 p-6 text-center">
      <h1 className="text-xl font-semibold">You&apos;re invited</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Invitation <code>{slug}</code>
      </p>
    </main>
  );
}
