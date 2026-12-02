import { cn } from "@/lib/cn";

import { FormPanel } from "./form-panel";

export function FormSection({
  title,
  description,
  children,
  contentClassName,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  contentClassName?: string;
}) {
  return (
    <FormPanel
      title={title}
      description={description}
      contentClassName={cn("grid gap-4 sm:grid-cols-2", contentClassName)}
    >
      {children}
    </FormPanel>
  );
}
