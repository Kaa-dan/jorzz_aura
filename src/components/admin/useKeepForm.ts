"use client";

import { startTransition } from "react";

/**
 * React resets a <form action={...}> after the action runs, which would wipe
 * what the admin typed whenever validation fails. Submitting through onSubmit
 * keeps the inputs as they are.
 */
export function keepFormSubmit(action: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}
