"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, ImagePlus, Loader2, Paperclip, Trash2, X } from "lucide-react";
import { saveTelex } from "@/app/admin/(console)/actions";
import { DocEditor } from "@/components/admin/doc-editor";
import { PendingButton } from "@/components/admin/form-controls";
import { DraftBanner } from "@/components/admin/aq-content/draft-banner";
import { useAqDraft } from "@/components/admin/aq-content/use-aq-draft";
import { TelexDocumentsField, docRows, type DocRow } from "@/components/admin/telex-documents-field";
import { Markdown } from "@/components/hub/markdown";
import { btnPrimary, btnSecondary, field, input, label } from "@/components/admin/ui";
import { telexProduct } from "@/lib/aq-modules/telex";
import { THUMBS } from "@/lib/aq-modules/types";
import {
  PUBLISH_STATUS,
  TELEX_ACCESS,
  deskNow,
  formatTelexDay,
  isThumbLink,
  splitParagraphs,
  telexDocView,
  telexHeadline,
  telexThumbSrc,
  type PublishStatus,
  type TelexAccess,
  type TelexItem,
} from "@/lib/content-types";

const ACCESS_AUDIENCE: Record<TelexAccess, string> = {
  public: "AQ ONE, AQ Flow and AQ ZERO members",
  growth: "AQ Flow and AQ ZERO members",
  enterprise: "AQ ZERO members only",
};

const THUMB_MAX_BYTES = 3 * 1024 * 1024;
const THUMB_EDGE = 1600;

/** Phone photos run to 10 MB; resize to a sharp hub-sized JPEG before it is sent. GIFs keep their animation. */
async function shrinkImage(file: File): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, THUMB_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 900_000 && file.type !== "image/heic") {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "thumbnail"}.jpg`, { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

type ThumbMode = "keep" | "file" | "url" | "remove";

export function TelexEditor({ item, knownTags, defaultAuthor }: { item?: TelexItem; knownTags: string[]; defaultAuthor: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [headline, setHeadline] = useState(item?.headline ?? "");
  const [body, setBody] = useState(item?.paragraphs.join("\n\n") ?? "");
  const [status, setStatus] = useState<PublishStatus>(item?.status ?? "published");
  const [access, setAccess] = useState<TelexAccess>(item?.access ?? "public");
  const [publishedAt, setPublishedAt] = useState(item?.publishedAt ?? deskNow());
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const savedThumb = item ? telexThumbSrc(item) : null;
  const [thumbMode, setThumbMode] = useState<ThumbMode>("keep");
  const [thumbPreview, setThumbPreview] = useState<string | null>(savedThumb);
  const [thumbLink, setThumbLink] = useState(item?.thumbnail && isThumbLink(item.thumbnail) ? item.thumbnail : "");
  const [thumbBusy, setThumbBusy] = useState(false);
  const [thumbError, setThumbError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [docs, setDocs] = useState<DocRow[]>(() => docRows(item?.documents));
  const [saveBlocked, setSaveBlocked] = useState(false);
  const [bodyError, setBodyError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);

  const paragraphs = useMemo(() => splitParagraphs(body), [body]);
  const docsUploading = docs.some((row) => row.state === "sending");
  const draftState = useMemo(
    () => ({
      headline,
      body,
      status,
      access,
      publishedAt,
      tags,
      thumbLink,
      documents: docs.flatMap((row) => (row.state === "ready" && row.doc ? [{ id: row.doc.id, name: row.doc.name, title: row.doc.title, size: row.doc.size }] : [])),
    }),
    [headline, body, status, access, publishedAt, tags, thumbLink, docs],
  );
  const draft = useAqDraft({
    kind: "telex",
    itemId: item?.id ?? "new",
    publishedAt: item?.publishedAt ?? null,
    state: draftState,
    uploading: docsUploading || thumbBusy,
    apply: (state) => {
      if (typeof state.headline === "string") setHeadline(state.headline);
      if (typeof state.body === "string") setBody(state.body);
      if (state.status === "published" || state.status === "draft" || state.status === "private") setStatus(state.status);
      if (state.access === "public" || state.access === "growth" || state.access === "enterprise") setAccess(state.access);
      if (typeof state.publishedAt === "string") setPublishedAt(state.publishedAt);
      if (Array.isArray(state.tags)) setTags(state.tags.filter((tag): tag is string => typeof tag === "string"));
      if (typeof state.thumbLink === "string") setThumbLink(state.thumbLink);
      if (Array.isArray(state.documents)) {
        setDocs(
          state.documents.flatMap((row) => {
            if (!row || typeof row !== "object") return [];
            const doc = row as { id?: string; name?: string; title?: string; size?: number };
            if (!doc.id || !doc.name) return [];
            return [{ key: doc.id, doc: { id: doc.id, name: doc.name, title: doc.title || doc.name, size: doc.size || 0 }, fileName: doc.name, size: doc.size || 0, progress: 100, state: "ready" as const, saved: true }];
          }),
        );
      }
    },
  });
  const readyDocs = docs.flatMap((row) => (row.state === "ready" && row.doc ? [row.doc] : []));
  const product = telexProduct({ headline, paragraphs, tags });

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  const showPreview = (src: string | null, local = false) => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = local ? src : null;
    setThumbPreview(src);
  };

  const clearFile = () => {
    if (fileRef.current) fileRef.current.value = "";
  };

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setThumbError("That file is not an image. Use a JPG, PNG, WebP or GIF.");
      clearFile();
      return;
    }
    setThumbError("");
    setThumbBusy(true);
    const ready = await shrinkImage(file);
    setThumbBusy(false);
    if (ready.size > THUMB_MAX_BYTES || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(ready.type)) {
      setThumbError(ready.size > THUMB_MAX_BYTES ? "That image is over 3 MB even after resizing. Pick a smaller one." : "Use a JPG, PNG, WebP or GIF.");
      clearFile();
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(ready);
    if (fileRef.current) fileRef.current.files = transfer.files;
    showPreview(URL.createObjectURL(ready), true);
    setThumbLink("");
    setThumbMode("file");
  };

  const typeLink = (value: string) => {
    setThumbLink(value);
    setThumbError("");
    if (isThumbLink(value.trim())) {
      clearFile();
      showPreview(value.trim());
      setThumbMode("url");
    } else if (thumbMode === "url") {
      showPreview(savedThumb);
      setThumbMode("keep");
    }
  };

  const removeThumb = () => {
    clearFile();
    setThumbLink("");
    setThumbError("");
    showPreview(null);
    setThumbMode("remove");
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const addTag = (raw: string) => {
    const next = raw
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (next.length) setTags((current) => Array.from(new Set([...current, ...next])));
    setTagDraft("");
  };

  const suggestions = knownTags.filter((tag) => !tags.includes(tag) && tag.toLowerCase().includes(tagDraft.toLowerCase())).slice(0, 8);
  const primaryLabel = status === "published" ? (item?.status === "published" ? "Update" : "Publish") : status === "private" ? "Save private" : "Save draft";

  return (
    <form
      ref={formRef}
      action={saveTelex}
      onSubmitCapture={() => {
        void import("@/app/admin/(console)/aq-drafts/actions").then(({ publishAqDraftAction }) => publishAqDraftAction("telex", item?.id ?? "new"));
      }}
      onSubmit={(event) => {
        if (!body.trim()) {
          event.preventDefault();
          setBodyError(true);
          document.getElementById("body")?.focus();
          return;
        }
        if (!docsUploading) return;
        event.preventDefault();
        setSaveBlocked(true);
      }}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"
    >
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="access" value={access} />
      <input type="hidden" name="tags" value={tags.join(",")} />

      <div className="lg:col-span-2">
        <DraftBanner
          label={draft.label}
          offer={draft.offer}
          conflict={draft.conflict}
          versions={draft.versions}
          onRestore={draft.restoreOffer}
          onDismiss={draft.dismissOffer}
          onKeepMine={draft.keepMine}
          onKeepTheirs={draft.keepTheirs}
          onRestoreVersion={(version) => void draft.restoreVersion(version)}
          onDiscard={() => void draft.discard()}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
          <label className={label} htmlFor="headline">
            Headline
          </label>
          <input
            id="headline"
            name="headline"
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            placeholder="Leave empty to use the first words of the message"
            className={`${field} mt-1.5 h-11 w-full text-[15px] font-semibold uppercase tracking-wide placeholder:normal-case placeholder:font-normal placeholder:tracking-normal`}
          />
          <div className="mt-5">
            <DocEditor
              id="body"
              name="body"
              title="Message"
              value={body}
              onChange={(next) => {
                setBody(next);
                if (bodyError && next.trim()) setBodyError(false);
              }}
              placeholder={"Paste or write the intel.\nPaste from Word, WPS or Google Docs keeps the formatting. Ctrl+S saves."}
              meta={`${paragraphs.length} ${paragraphs.length === 1 ? "paragraph" : "paragraphs"}`}
              minHeight={340}
              error={bodyError ? "Write the message before saving." : undefined}
            />
          </div>
        </section>

        <TelexDocumentsField telexId={item?.id} rows={docs} setRows={setDocs} />

        <section className="overflow-hidden aq-card">
          <div className="flex items-center gap-2 border-b border-border bg-s2/50 px-5 py-2.5">
            <Eye className="h-4 w-4 text-blue" />
            <p className="text-[12.5px] font-semibold text-ink">Hub preview</p>
            <span className="ml-auto text-[12px] text-dim">{status === "published" ? `Visible to ${ACCESS_AUDIENCE[access]}` : "Hidden from members until published"}</span>
          </div>
          <article className="grid gap-4 px-5 py-4 sm:grid-cols-[192px_minmax(0,1fr)]">
            <div className="relative aspect-video self-start overflow-hidden rounded-lg border border-border bg-s2">
              {thumbPreview ? (
                // eslint-disable-next-line @next/next/no-img-element -- local previews and links to any host
                <img src={thumbPreview} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
              ) : null}
              {/* eslint-disable-next-line @next/next/no-img-element -- local previews and links to any host */}
              <img src={thumbPreview ?? THUMBS[product]} alt="" referrerPolicy="no-referrer" className={`absolute inset-0 h-full w-full ${thumbPreview ? "object-contain" : "object-cover"}`} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wide text-dim">{formatTelexDay(publishedAt)}</p>
              <h3 className="mt-2 text-[15px] font-bold uppercase leading-snug tracking-wide text-ink">{telexHeadline({ headline, paragraphs })}</h3>
              {paragraphs.length ? (
                <Markdown text={paragraphs.join("\n\n")} images polish className="mt-3 text-[13.5px] text-ink" />
              ) : (
                <p className="mt-3 text-[13.5px] text-dim">The message body shows here.</p>
              )}
              {tags.length ? (
                <div className="mt-3 flex flex-wrap gap-1">
                  {tags.map((tag) => (
                    <span key={tag} className="rounded-md bg-blue-light px-1.5 py-0.5 text-[11px] font-semibold text-blue">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
              {readyDocs.length ? (
                <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
                  {readyDocs.map((doc) => (
                    <li key={doc.id} className="flex items-center gap-2 text-[12.5px]">
                      <Paperclip className="h-3.5 w-3.5 shrink-0 text-blue" />
                      <span className="min-w-0 truncate font-semibold text-ink">{doc.title || doc.name}</span>
                      <span className="shrink-0 text-dim">
                        {doc.name.split(".").pop()?.toUpperCase()} · {telexDocView(doc.name) === "download" ? "download" : "opens in the app"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </article>
        </section>
      </div>

      <aside className="flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
          <p className={label}>Status</p>
          <div className="mt-1.5 grid grid-cols-3 rounded-lg border border-border bg-s2/60 p-0.5">
            {PUBLISH_STATUS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setStatus(option.value)}
                className={`rounded-md py-1.5 text-[12.5px] font-semibold transition ${
                  status === option.value ? "bg-white text-ink shadow-sm" : "text-mid hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <label className={`${label} mt-4`} htmlFor="publishedAt">
            Publish time
          </label>
          <input
            id="publishedAt"
            name="publishedAt"
            type="datetime-local"
            value={publishedAt}
            onChange={(event) => setPublishedAt(event.target.value)}
            className={`${input} mt-1.5 font-mono text-[12.5px]`}
          />

          <p className={`${label} mt-4`}>Access</p>
          <div className="mt-1.5 grid gap-1.5">
            {TELEX_ACCESS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setAccess(option.value)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                  access === option.value ? "border-blue bg-blue-light/60 ring-1 ring-blue/30" : "border-border bg-white hover:border-blue/40"
                }`}
              >
                <span className="text-[13px] font-semibold text-ink">{option.label}</span>
                <span className="text-[11.5px] text-mid">{option.hint}</span>
              </button>
            ))}
          </div>

          <label className={`${label} mt-4`} htmlFor="author">
            Author
          </label>
          <input id="author" name="author" defaultValue={item?.author ?? defaultAuthor} className={`${input} mt-1.5`} />

          <div className="mt-5 flex gap-2 border-t border-border pt-4">
            <PendingButton type="submit" className={`${btnPrimary} flex-1`} pendingLabel="Saving…">
              {primaryLabel}
            </PendingButton>
            {status !== "draft" ? (
              <PendingButton type="submit" name="intent" value="draft" className={btnSecondary}>
                Save draft
              </PendingButton>
            ) : null}
          </div>
          {saveBlocked && docsUploading ? <p className="mt-2 text-[12px] font-medium text-danger">A document is still uploading. Save once it finishes.</p> : null}
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
          <input type="hidden" name="thumbnailMode" value={thumbMode} />
          <div className="flex items-baseline justify-between gap-2">
            <p className={label}>Thumbnail</p>
            {thumbMode !== "keep" ? <span className="text-[11.5px] font-semibold text-blue">Saves with the message</span> : null}
          </div>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void pickImage(event.dataTransfer.files[0]);
            }}
            className={`relative mt-1.5 aspect-video overflow-hidden rounded-xl border bg-s2 ${dragging ? "border-blue ring-2 ring-blue/25" : "border-border"}`}
          >
            {thumbPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local previews and links to any host
              <img src={thumbPreview} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- local previews and links to any host */}
            <img
              src={thumbPreview ?? THUMBS[product]}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => thumbPreview && setThumbError("That image did not load. Check the link, or upload the file instead.")}
              className={`absolute inset-0 h-full w-full ${thumbPreview ? "object-contain" : "object-cover opacity-60 grayscale-[30%]"}`}
            />
            {!thumbPreview ? (
              <span className="absolute inset-x-2 bottom-2 rounded-md bg-white/90 px-2 py-1 text-center text-[11.5px] font-medium text-mid shadow-sm">
                No thumbnail yet. Members see the {product.toLowerCase()} picture.
              </span>
            ) : null}
            {thumbBusy ? (
              <span className="absolute inset-0 flex items-center justify-center gap-2 bg-white/70 text-[12.5px] font-semibold text-ink">
                <Loader2 className="h-4 w-4 animate-spin" /> Preparing image…
              </span>
            ) : null}
          </div>
          <input
            ref={fileRef}
            id="thumbnail-file"
            name="thumbnailFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={(event) => void pickImage(event.target.files?.[0])}
          />
          <div className="mt-2.5 flex gap-2">
            <label htmlFor="thumbnail-file" className={`${btnSecondary} flex-1 cursor-pointer justify-center`}>
              <ImagePlus className="h-4 w-4" />
              {thumbPreview ? "Replace image" : "Upload image"}
            </label>
            {thumbPreview ? (
              <button type="button" onClick={removeThumb} className={btnSecondary} aria-label="Remove thumbnail">
                <Trash2 className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <label className={`${label} mt-3`} htmlFor="thumbnail-url">
            Or paste an image link
          </label>
          <input
            id="thumbnail-url"
            name="thumbnailUrl"
            type="text"
            inputMode="url"
            value={thumbLink}
            onChange={(event) => typeLink(event.target.value)}
            placeholder="https://…"
            className={`${input} mt-1.5 font-mono text-[12.5px]`}
          />
          {thumbError ? <p className="mt-2 text-[12px] font-medium text-danger">{thumbError}</p> : null}
          <p className="mt-2 text-[12px] leading-relaxed text-dim">
            JPG, PNG, WebP or GIF. Best at 16:9, for example 1280 × 720, the shape of the hub boxes. The whole picture always shows, nothing is cropped; other shapes get a soft blurred fill at the edges, as in this box. Large photos are resized for you. The newest five flashes fill the boxes at the top of the hub, the newest in the large one.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
          <label className={label} htmlFor="tag-input">
            Tags
          </label>
          <div className="mt-1.5 flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-white px-2 py-1.5 focus-within:border-blue/50 focus-within:ring-2 focus-within:ring-blue/15">
            {tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-blue-light py-0.5 pl-2 pr-1 text-[12px] font-semibold text-blue">
                {tag}
                <button type="button" aria-label={`Remove ${tag}`} onClick={() => setTags(tags.filter((t) => t !== tag))} className="rounded p-0.5 hover:bg-blue/10">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              id="tag-input"
              value={tagDraft}
              onChange={(event) => setTagDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  addTag(tagDraft);
                } else if (event.key === "Backspace" && !tagDraft && tags.length) {
                  setTags(tags.slice(0, -1));
                }
              }}
              onBlur={() => tagDraft && addTag(tagDraft)}
              placeholder={tags.length ? "" : "Urea, China, Brazil"}
              className="min-w-[6rem] flex-1 bg-transparent px-1 text-[13px] text-ink outline-none placeholder:text-dim"
            />
          </div>
          {suggestions.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {suggestions.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => addTag(tag)}
                  className="rounded-md border border-dashed border-border px-1.5 py-0.5 text-[11.5px] text-mid transition hover:border-blue/40 hover:text-blue"
                >
                  + {tag}
                </button>
              ))}
            </div>
          ) : null}
          <p className="mt-2 text-[12px] text-dim">Press Enter or comma to add. Tags filter the Telex list here.</p>
        </section>
      </aside>
    </form>
  );
}
