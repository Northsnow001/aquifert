"use client";

import { useState, useTransition } from "react";
import { submitDocUploadAction } from "@/app/upload/actions";

export function UploadForm({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const [name, setName] = useState("");
  if (done) {
    return (
      <div className="rounded-xl border border-line bg-surface-subtle px-4 py-5">
        <p className="text-base font-bold text-navy-900">{done} received</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">It is on the trade. You can close this page.</p>
      </div>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const body = new FormData(event.currentTarget);
        const chosen = body.get("file");
        if (!(chosen instanceof File) || chosen.size <= 0) {
          setMessage("Choose a file.");
          return;
        }
        setMessage("");
        start(async () => {
          const result = await submitDocUploadAction(body);
          if (!result.ok) {
            setMessage(result.message);
            return;
          }
          setDone(result.title);
        });
      }}
    >
      <input type="hidden" name="token" value={token} />
      <label className="block text-sm font-bold text-navy-900">
        Document
        <input
          name="file"
          type="file"
          required
          accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
          className="mt-2 block w-full rounded-xl border border-line bg-white px-3 py-3 text-sm"
          onChange={(event) => setName(event.target.files?.[0]?.name ?? "")}
        />
      </label>
      <p className="text-xs text-ink-muted">{name ? name : "PDF or image, up to 4 MB."}</p>
      {message ? <p className="text-sm font-semibold text-red-700">{message}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-xl bg-[#178F6B] px-5 text-sm font-bold text-white disabled:opacity-60">
        {pending ? "Uploading…" : "Upload"}
      </button>
    </form>
  );
}
