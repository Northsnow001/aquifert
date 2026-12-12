"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordInput({
  id,
  value,
  onChange,
  className,
  autoComplete,
  required,
  autoFocus,
  describedBy,
  label = "password",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  autoComplete: string;
  required?: boolean;
  autoFocus?: boolean;
  describedBy?: string;
  label?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative mt-1">
      <input
        id={id}
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={className}
        style={{ paddingRight: "2.75rem" }}
        required={required}
        autoFocus={autoFocus}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-navy-900"
        aria-label={shown ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={shown}
        onClick={() => setShown((current) => !current)}
      >
        {shown ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}
