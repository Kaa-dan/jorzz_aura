"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveCategory } from "@/app/admin/actions";
import { ImageUploader } from "./ImageUploader";
import { Card, FormStatus, hintCls, inputCls, labelCls } from "./ui";
import { keepFormSubmit } from "./useKeepForm";

export type CategoryFormValues = { id: string; slug: string; name: string; blurb: string; image?: string; active: boolean };

export function CategoryForm({ category: c }: { category?: CategoryFormValues }) {
  const [state, action, pending] = useActionState(saveCategory, undefined);
  const [uploading, setUploading] = useState(false);
  return (
    <form onSubmit={keepFormSubmit(action)} className="max-w-3xl space-y-5 sm:space-y-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Card title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Name<input name="name" required maxLength={40} defaultValue={c?.name} placeholder="Earrings" className={inputCls} /></label>
          <label className={labelCls}>
            URL slug
            <input name="slug" defaultValue={c?.slug} disabled={!!c} placeholder="made from the name" className={inputCls} />
            <span className={hintCls}>{c ? "Fixed, so existing links keep working." : "jorzzaura.com/collections/slug. It can't be changed later."}</span>
          </label>
          <label className={`${labelCls} sm:col-span-2`}>
            Short description
            <input name="blurb" maxLength={120} defaultValue={c?.blurb} placeholder="Huggies, hoops and statement drops" className={inputCls} />
            <span className={hintCls}>Shown on the category page, and on the home page when it is your only category.</span>
          </label>
        </div>
        <label className="mt-4 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="h-4 w-4 accent-[var(--color-ink)]" /> Visible in store
        </label>
        <p className="text-xs text-muted">A category appears on the shop once it has at least one visible product.</p>
      </Card>

      <Card title="Cover image" description="Optional. Without one, the shop uses a photo of a bestseller in this category.">
        <ImageUploader name="image" max={1} aspect="aspect-[4/5]" initial={c?.image ? [c.image] : []} onBusyChange={setUploading} hint="About 1600 × 2000. Keep the piece in the centre: the edges are cropped on some screens." />
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || uploading} className="btn btn-dark disabled:opacity-60">
          {uploading ? "Uploading…" : pending ? "Saving…" : c ? "Save category" : "Add category"}
        </button>
        <Link href="/admin/categories" className="btn btn-outline">Cancel</Link>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
