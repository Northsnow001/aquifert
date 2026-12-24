"use client";

import { useState, useTransition } from "react";
import { submitUploadAction } from "@/app/u/actions";

type Doc = { id: string; name: string };

export function PublicUpload({ token, tradeRef, product, terms, party, contact, company, expires, documents }: { token: string; tradeRef: string; product: string; terms: string; party: "buyer" | "supplier"; contact: string; company: string; expires: string; documents: Doc[] }) {
  const [files, setFiles] = useState<Record<string, File>>({});
  const [note, setNote] = useState("");
  const [done, setDone] = useState<{ count: number; contact: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const added = Object.keys(files).length;

  if (done) {
    return (
      <main style={{ maxWidth: 640, margin: "48px auto", padding: 24, fontFamily: "Inter, sans-serif", color: "#13263a" }}>
        <img src="/brand/logo-v2.png" alt="Aquifert" height={28} />
        <h1>Thank you, {done.contact.split(" ")[0]}</h1>
        <p>{done.count} document{done.count === 1 ? "" : "s"} filed against {tradeRef}. You can close this page.</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 720, margin: "32px auto", padding: 24, fontFamily: "Inter, sans-serif", color: "#13263a" }}>
      <img src="/brand/logo-v2.png" alt="Aquifert" height={28} />
      <p style={{ color: "#5b6670" }}>Secure upload link · expires {expires}</p>
      <h1>{tradeRef} · {product}</h1>
      <p>Requested by Aquifert Trade Operations · for {company}</p>
      <p style={{ color: "#5b6670" }}>{terms}</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData();
        form.set("token", token);
        form.set("note", note);
        for (const [id, file] of Object.entries(files)) form.set(`file-${id}`, file);
        start(async () => {
          const result = await submitUploadAction(form);
          if (!result.ok) setError(result.message);
          else setDone({ count: result.count, contact });
        });
      }}>
        {documents.map((doc) => (
          <label key={doc.id} style={{ display: "block", border: "1px solid #e4e7e3", borderRadius: 16, padding: 14, marginTop: 12 }}>
            <strong>{doc.name}</strong>
            <div style={{ color: "#5b6670", fontSize: 13 }}>{party === "buyer" ? "Buyer document" : "Supplier document"}</div>
            <input type="file" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setFiles((current) => ({ ...current, [doc.id]: file }));
            }} />
            {files[doc.id] ? <div>{files[doc.id].name} · choose again to replace</div> : null}
          </label>
        ))}
        <label style={{ display: "block", marginTop: 16 }}>Note to Aquifert (optional)
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} style={{ width: "100%", marginTop: 6 }} />
        </label>
        <p>{added} of {documents.length} documents added</p>
        {error ? <p role="alert">{error}</p> : null}
        <button type="submit" disabled={pending || added < 1} style={{ minHeight: 40, borderRadius: 10, background: "#13263a", color: "#fff", border: 0, padding: "0 16px" }}>Submit documents</button>
      </form>
    </main>
  );
}
