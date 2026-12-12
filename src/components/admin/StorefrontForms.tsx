"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveAnnouncements, saveBanner } from "@/app/admin/actions";
import { ImageUploader } from "./ImageUploader";
import { Card, FormStatus, hintCls, inputCls, labelCls } from "./ui";
import { keepFormSubmit } from "./useKeepForm";

export function AnnouncementsForm({ initial, placeholder }: { initial: string[]; placeholder: string[] }) {
  const [state, action, pending] = useActionState(saveAnnouncements, undefined);
  return (
    <form onSubmit={keepFormSubmit(action)} className="space-y-3">
      <label className={labelCls}>
        Messages, one per line
        <textarea name="announcements" rows={5} defaultValue={initial.join("\n")} placeholder={placeholder.join("\n")} className={inputCls} />
        <span className={hintCls}>They rotate in the dark bar above the header. Featured offer codes are added in front automatically. Leave empty for the defaults shown.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-dark disabled:opacity-60">{pending ? "Saving…" : "Save messages"}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export type BannerFormValues = {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  image: string;
  mobileImage?: string;
  tone: "dark" | "light";
  active: boolean;
  startsAt: string;
  endsAt: string;
};

export function BannerForm({ banner }: { banner?: BannerFormValues }) {
  const [state, action, pending] = useActionState(saveBanner, undefined);
  const b = banner;
  return (
    <form onSubmit={keepFormSubmit(action)} className="max-w-4xl space-y-5 sm:space-y-6">
      {b && <input type="hidden" name="id" value={b.id} />}
      <Card title="Images" description="Wide image for tablets and computers; an optional tall crop for phones. Keep the product to one side so the text has room.">
        <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
          <div>
            <p className={`${labelCls} mb-2`}>Desktop · about 2400 × 1200</p>
            <ImageUploader name="image" max={1} aspect="aspect-[2/1]" initial={b?.image ? [b.image] : []} />
          </div>
          <div>
            <p className={`${labelCls} mb-2`}>Phone · about 1200 × 1500</p>
            <ImageUploader name="mobileImage" max={1} aspect="aspect-[4/5]" initial={b?.mobileImage ? [b.mobileImage] : []} hint="Optional. Without it, phones use a crop of the desktop image." />
          </div>
        </div>
      </Card>

      <Card title="Text">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Small heading<input name="eyebrow" defaultValue={b?.eyebrow} maxLength={60} placeholder="The festive edit" className={inputCls} /></label>
          <label className={labelCls}>Heading<input name="title" required defaultValue={b?.title} maxLength={80} placeholder="Gold for every celebration" className={inputCls} /></label>
          <label className={`${labelCls} sm:col-span-2`}>Text<textarea name="subtitle" rows={2} defaultValue={b?.subtitle} maxLength={200} className={inputCls} /></label>
          <label className={labelCls}>Button label<input name="ctaLabel" defaultValue={b?.ctaLabel} maxLength={30} placeholder="Shop the edit" className={inputCls} /></label>
          <label className={labelCls}>
            Button link
            <input name="ctaHref" defaultValue={b?.ctaHref} placeholder="/shop?edit=gifts" className={inputCls} />
            <span className={hintCls}>A page on the shop, like /collections/rings, or a full https:// link.</span>
          </label>
          <label className={labelCls}>
            Text colour
            <select name="tone" defaultValue={b?.tone ?? "dark"} className={inputCls}>
              <option value="dark">Dark text (for light images)</option>
              <option value="light">Light text (for dark images)</option>
            </select>
          </label>
        </div>
      </Card>

      <Card title="Schedule" description="Optional. India time. Outside these dates the banner hides itself.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelCls}>Show from<input name="startsAt" type="datetime-local" defaultValue={b?.startsAt} className={inputCls} /></label>
          <label className={labelCls}>Show until<input name="endsAt" type="datetime-local" defaultValue={b?.endsAt} className={inputCls} /></label>
        </div>
        <label className="mt-4 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={b?.active ?? true} className="h-4 w-4 accent-[var(--color-ink)]" /> Active</label>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-dark disabled:opacity-60">{pending ? "Saving…" : b ? "Save banner" : "Add banner"}</button>
        <Link href="/admin/storefront" className="btn btn-outline">Cancel</Link>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
