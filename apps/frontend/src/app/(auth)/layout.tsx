import React from 'react';
import { LifeBuoy } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted p-4">
      <div className="flex flex-col items-center gap-6 w-full max-w-md">
        <div className="flex items-center gap-2">
          <LifeBuoy className="size-6 text-primary" strokeWidth={1.5} />
          <span className="text-lg font-semibold text-foreground">Helpdesk</span>
        </div>
        {children}
      </div>
    </div>
  );
}
