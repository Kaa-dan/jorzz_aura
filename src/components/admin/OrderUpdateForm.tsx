"use client";

import { keepFormSubmit } from "./useKeepForm";
import { useActionState } from "react";
import { updateOrder } from "@/app/admin/actions";

const input = "mt-1.5 w-full border border-line bg-white px-3 py-2 text-sm outline-none focus:border-gold-dark";
const statuses = ["pending_payment", "paid", "confirmed", "shipped", "delivered", "cancelled"] as const;

export function OrderUpdateForm({
  id,
  status,
  carrier,
  trackingNumber,
}: {
  id: string;
  status: string;
  carrier?: string;
  trackingNumber?: string;
}) {
  const [state, action, pending] = useActionState(updateOrder, undefined);
  return (
    <form onSubmit={keepFormSubmit(action)} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className="block text-xs uppercase tracking-[0.12em] text-muted">
        Status
        <select name="status" defaultValue={status} className={input}>
          {statuses.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
      </label>
      <label className="block text-xs uppercase tracking-[0.12em] text-muted">
        Courier
        <input name="carrier" defaultValue={carrier} placeholder="Delhivery, Blue Dart…" className={input} />
      </label>
      <label className="block text-xs uppercase tracking-[0.12em] text-muted">
        Tracking number
        <input name="trackingNumber" defaultValue={trackingNumber} className={input} />
      </label>
      {state && !state.error && <p role="status" className="text-sm text-green-800">Saved.</p>}
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-dark w-full disabled:opacity-60">
        {pending ? "Saving…" : "Update order"}
      </button>
      <p className="text-xs text-muted">Cancelling returns the items to stock. Use it for store returns too.</p>
    </form>
  );
}
