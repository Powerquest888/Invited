export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 px-5 py-16">
      <h1 className="font-serif text-[44px] leading-[1.1] font-semibold tracking-[-0.02em]">
        Get a clear answer
        <br />
        before the booking.
      </h1>
      <p className="text-ink-soft max-w-xl text-lg leading-relaxed">
        Invitations with a named host, a real deadline, and a reason it matters.
        Guests reply in one tap — no account needed.
      </p>
      <a href="/login" className="btn w-fit">
        Host sign in
      </a>
    </main>
  );
}
