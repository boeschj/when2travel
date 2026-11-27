import { useEffect, useRef } from "react";
import type { FormEventHandler, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const STEP_COPY = {
  back: "Back",
  progress: "Step",
} as const;

interface FormStepProps {
  heading: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  className?: string;
}

export function FormStep({ heading, children, actions, onSubmit, className }: FormStepProps) {
  const formClassName = cn(
    "flex w-full min-w-0 max-w-md flex-1 flex-col gap-7 md:max-w-lg md:gap-4 md:[@media(min-height:50rem)]:gap-7",
    className,
  );
  return (
    <main className="relative z-10 flex flex-1 flex-col items-center px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-6 md:py-3 md:[@media(min-height:50rem)]:py-8">
      <form
        className={formClassName}
        onSubmit={onSubmit}
      >
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-7 md:gap-4 md:[@media(min-height:50rem)]:gap-7">
          {heading}
          <div className="min-w-0">{children}</div>
        </div>
        <footer className="border-border/70 mx-auto w-full max-w-lg border-t pt-4 md:pt-2 md:[@media(min-height:50rem)]:pt-4">
          {actions}
        </footer>
      </form>
    </main>
  );
}

interface FormStepHeadingProps {
  step: number;
  totalSteps: number;
  heading: string;
  description?: string;
}

export function FormStepHeading({ step, totalSteps, heading, description }: FormStepHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    globalThis.scrollTo(0, 0);
  }, [step]);

  return (
    <header className="space-y-3 text-center md:space-y-2">
      <p className="text-primary text-xs font-semibold tracking-wider">
        {STEP_COPY.progress} {step} of {totalSteps}
      </p>
      <h1
        className="text-foreground text-3xl leading-tight font-extrabold tracking-tight text-balance outline-none md:text-4xl"
        ref={headingRef}
        tabIndex={-1}
      >
        {heading}
      </h1>
      {description && (
        <p className="text-muted-foreground text-base leading-relaxed text-pretty wrap-anywhere md:leading-normal">
          {description}
        </p>
      )}
    </header>
  );
}

interface FormStepActionsProps {
  submitLabel: string;
  isDisabled?: boolean;
  onBack?: () => void;
}

export function FormStepActions({ submitLabel, isDisabled, onBack }: FormStepActionsProps) {
  return (
    <div className="flex gap-3">
      {onBack && (
        <Button
          type="button"
          variant="outline"
          className="h-14 hover:scale-100 md:h-12"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" />
          {STEP_COPY.back}
        </Button>
      )}
      <Button
        type="submit"
        className="h-14 min-w-0 flex-1 px-3 hover:scale-100 md:h-12"
        disabled={isDisabled}
      >
        {submitLabel}
      </Button>
    </div>
  );
}
