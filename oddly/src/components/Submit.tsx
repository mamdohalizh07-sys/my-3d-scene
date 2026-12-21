"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";

export function Submit({ className = "btn btn-main", children, disabled, ...rest }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button {...rest} type="submit" className={className} disabled={pending || disabled} aria-busy={pending}>{children}</button>;
}
