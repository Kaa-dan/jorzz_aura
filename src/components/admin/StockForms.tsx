"use client";

import { useActionState, useEffect, useRef } from "react";
import { adjustStock, receiveStock } from "@/app/admin/actions";
import { FormStatus, hintCls, inputCls, labelCls } from "./ui";
import { keepFormSubmit } from "./useKeepForm";

type Props = { id: string; optionName?: string; variants: { value: string; stock: number }[]; supplier?: string; costPrice?: number };

/** Clears the form after a successful save, so the next entry starts fresh. */
function useResetOnSuccess(state: { error?: string; message?: string } | undefined) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.reset();
  }, [state]);
  return ref;
}

export function ReceiveStockForm({ id, optionName, variants, supplier, costPrice }: Props) {
  const [state, action, pending] = useActionState(receiveStock, undefined);
  const ref = useResetOnSuccess(state);
  const rows = variants.length ? variants : [{ value: "", stock: 0 }];
  return (
    <form ref={ref} onSubmit={keepFormSubmit(action)} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <div className={`grid gap-3 ${rows.length > 1 ? "grid-cols-2 sm:grid-cols-3" : ""}`}>
        {rows.map((v) => (
          <label key={v.value} className={labelCls}>
            {v.value ? `${optionName ?? "Option"} ${v.value}` : "Quantity received"}
            <input type="hidden" name="variant" value={v.value} />
            <input name="qty" type="number" inputMode="numeric" min={0} placeholder="0" className={inputCls} />
          </label>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Cost per piece (₹)
          <input name="unitCost" type="number" inputMode="decimal" min={0} step="0.01" required defaultValue={costPrice} className={inputCls} />
          <span className={hintCls}>Your average cost is recalculated from this.</span>
        </label>
        <label className={labelCls}>Supplier<input name="supplier" defaultValue={supplier} className={inputCls} /></label>
      </div>
      <label className={labelCls}>Note<input name="note" placeholder="Invoice no., batch…" className={inputCls} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-dark disabled:opacity-60">{pending ? "Saving…" : "Add to stock"}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function AdjustStockForm({ id, optionName, variants }: Props) {
  const [state, action, pending] = useActionState(adjustStock, undefined);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} onSubmit={keepFormSubmit(action)} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        {variants.length > 0 ? (
          <label className={labelCls}>
            {optionName ?? "Option"}
            <select name="variant" className={inputCls}>
              {variants.map((v) => <option key={v.value} value={v.value}>{v.value} ({v.stock} in stock)</option>)}
            </select>
          </label>
        ) : (
          <input type="hidden" name="variant" value="" />
        )}
        <label className={labelCls}>
          Reason
          <select name="reason" className={inputCls} defaultValue="adjustment">
            <option value="adjustment">Stock count correction</option>
            <option value="damaged">Damaged</option>
            <option value="lost">Lost / missing</option>
            <option value="return">Customer return (back in stock)</option>
          </select>
        </label>
        <label className={labelCls}>
          Change
          <select name="mode" className={inputCls} defaultValue="set">
            <option value="set">Set stock to</option>
            <option value="add">Add</option>
            <option value="remove">Remove</option>
          </select>
        </label>
        <label className={labelCls}>Quantity<input name="qty" type="number" inputMode="numeric" min={0} required className={inputCls} /></label>
      </div>
      <label className={labelCls}>Note<input name="note" placeholder="What happened?" className={inputCls} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-outline disabled:opacity-60">{pending ? "Saving…" : "Adjust stock"}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
