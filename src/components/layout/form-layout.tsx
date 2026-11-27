import type { ReactNode } from "react";

interface PageLayoutProps {
  children: ReactNode;
}

export function PageLayout({ children }: PageLayoutProps) {
  return (
    <div className="bg-background text-foreground relative flex min-h-dvh w-full flex-col">
      {children}
    </div>
  );
}
