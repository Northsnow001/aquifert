import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/trade-design/ui/button';

interface CertificateDropzoneProps {
  certificateName: string;
  supplierName: string;
  onUpload: (file?: File) => void;
  onRequest?: () => void;
}

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

/** Upload area for a missing certificate. Validates type and size on the client (the server must too). */
export function CertificateDropzone({ certificateName, supplierName, onUpload, onRequest }: CertificateDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return setError('Use a PDF, PNG or JPG file.');
    if (file.size > MAX_BYTES) return setError('The file is larger than 10 MB.');
    setError(null);
    onUpload(file);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files[0]); }}
      className={`flex flex-col items-center gap-2.5 rounded-card border-2 border-dashed bg-white px-6 py-12 text-center ${dragging ? 'border-blue bg-blue-tint' : 'border-line-dashed'}`}
    >
      <span className="flex size-14 items-center justify-center rounded-2xl bg-blue-soft text-blue"><Upload className="size-6" aria-hidden="true" /></span>
      <p className="text-[17px] font-bold">Upload the supplier’s {certificateName}</p>
      <p className="max-w-md text-sm text-ink-muted">PDF or image, up to 10 MB. Drop it here or choose a file. Request it from {supplierName} if you don’t have it yet.</p>
      {error ? <p role="alert" className="text-sm font-semibold text-red-text">{error}</p> : null}
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Button variant="blue" onClick={() => inputRef.current?.click()}>Choose file</Button>
        {/* TODO: send a document request to the supplier. */}
        <Button variant="secondary" onClick={onRequest}>Request from supplier</Button>
      </div>
      <input ref={inputRef} type="file" accept={ACCEPT.join(',')} className="sr-only" aria-label={`Upload ${certificateName}`} onChange={(e) => accept(e.target.files?.[0])} />
    </div>
  );
}
