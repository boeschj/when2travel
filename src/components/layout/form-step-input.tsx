import type { ChangeEvent, ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { useFormFieldContext } from "@/components/ui/tanstack-form";

type FormStepInputProps = ComponentProps<typeof Input>;

export function FormStepInput(props: FormStepInputProps) {
  const field = useFormFieldContext<string>();

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    field.handleChange(event.target.value);
  }

  return (
    <Input
      type="text"
      value={field.state.value}
      onChange={handleChange}
      onBlur={field.handleBlur}
      className="border-border bg-card placeholder:text-muted-foreground/75 aria-invalid:border-destructive h-14"
      hideHelperText
      {...props}
    />
  );
}
