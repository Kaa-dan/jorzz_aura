"use client";

import { keepFormSubmit } from "./useKeepForm";
import { useActionState } from "react";
import { login } from "@/app/admin/actions";

const input = "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-gold-dark";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form onSubmit={keepFormSubmit(action)} className="mt-8 space-y-4">
      <label className="block text-xs uppercase tracking-[0.15em]">
        Email
        <input name="email" type="email" autoComplete="username" required className={`${input} mt-2`} />
      </label>
      <label className="block text-xs uppercase tracking-[0.15em]">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={`${input} mt-2`} />
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-dark w-full disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
