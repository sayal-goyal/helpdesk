import { LifeBuoy } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <LifeBuoy className="size-16 text-foreground/80" strokeWidth={1.5} />
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">Helpdesk</h1>
      <p className="max-w-md text-center text-foreground/60">
        Support ticket management system. Authentication and dashboard coming in the next phase.
      </p>
    </main>
  );
}
