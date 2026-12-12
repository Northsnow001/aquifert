"use client";

import { useState } from "react";
import { Link, useSearchParams } from "@/marketing/router";
import { Loader2 } from "lucide-react";
import { PasswordInput } from "@/marketing/components/PasswordInput";
import { Logo } from "@/marketing/components/shared/Logo";
import { Button } from "@/marketing/components/ui/button";
import { isAdminUser } from "@/lib/admin-access";
import { friendlyAuthError } from "@/marketing/lib/auth-errors";
import { confirmEmailCode, signInWithPasswordThenOtp } from "@/marketing/lib/password-sign-in";
import { safeRedirectPath } from "@/marketing/lib/redirect";
import { isSupabaseBrowserConfigured } from "@/marketing/lib/supabase";
import { track } from "@/lib/analytics";

const inputCls =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20";

const NOT_CONFIGURED =
  "Sign-in is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable Supabase Auth.";

export default function Login({ subtitle = "Access your AQ ONE Fertiliser Portal" }: { subtitle?: string }) {
  const [params] = useSearchParams();
  const redirectTo = safeRedirectPath(params.get("redirect_to") ?? params.get("next") ?? undefined);

  const passwordSaved = params.get("set") === "1";
  const passwordReset = params.get("reset") === "1";
  const accountDeleted = params.get("account") === "deleted";
  const [email, setEmail] = useState(() => params.get("email")?.trim() ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [honey, setHoney] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honey) {
      setError(null);
      return;
    }
    if (!isSupabaseBrowserConfigured()) {
      setError(NOT_CONFIGURED);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const address = email.trim().toLowerCase();
      if (needsCode) {
        const data = await confirmEmailCode(address, code);
        track("login", { method: "email" });
        const admin = isAdminUser({
          email: data.user.email ?? address,
          admin: data.user.app_metadata?.role === "admin",
        });
        const home = admin ? "/admin" : "/hub";
        window.location.assign(redirectTo === "/" ? home : redirectTo);
        return;
      }
      const signed = await signInWithPasswordThenOtp(address, password);
      if (signed.needsCode) {
        setNeedsCode(true);
        setPending(false);
        return;
      }
      track("login", { method: "email" });

      // Full navigation so the server sees the new session cookie on the first hub render.
      const admin = isAdminUser({
        email: signed.user.email ?? address,
        admin: signed.user.app_metadata?.role === "admin",
      });
      const home = admin ? "/admin" : "/hub";
      window.location.assign(redirectTo === "/" ? home : redirectTo);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Sign-in failed.";
      setError(friendlyAuthError(message, "login"));
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Link to="/" aria-label="Aquifert home" className="inline-block transition-opacity hover:opacity-80">
            <Logo size={36} />
          </Link>
          <h1 className="mt-8 text-2xl font-bold tracking-tight text-navy-900">Sign in</h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>

          <form className="mt-6" onSubmit={onSubmit}>
            <input
              type="text"
              value={honey}
              onChange={(e) => setHoney(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
              name="company_website"
            />
            <label htmlFor="login-email" className="text-[13px] font-semibold text-navy-900">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputCls} mt-1`}
              placeholder="name@company.com"
              required
            />
            {needsCode ? (
              <div className="mt-4">
                <label htmlFor="login-code" className="text-[13px] font-semibold text-navy-900">
                  One-time password
                </label>
                <p className="mt-1 text-[13px] text-slate-600">We sent a one-time password to {email.trim().toLowerCase()}. Enter it to finish signing in. It works once.</p>
                <input
                  id="login-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className={`${inputCls} mt-1`}
                  required
                />
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-[13px] font-semibold text-navy-900">
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-[12.5px] font-medium text-navy-700 underline-offset-2 hover:underline">
                    Forgot your password?
                  </Link>
                </div>
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  value={password}
                  onChange={setPassword}
                  className={inputCls}
                  required
                />
              </>
            )}
            {passwordSaved && !error && (
              <p className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[13px] text-teal-900" role="status">
                Password saved. Sign in with your email and new password to continue.
              </p>
            )}
            {passwordReset && !error && (
              <p className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[13px] text-teal-900" role="status">
                Password updated. Sign in with your new password to continue.
              </p>
            )}
            {accountDeleted && !error && (
              <p className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[13px] text-teal-900" role="status">
                Your account has been deleted. You can register again any time.
              </p>
            )}
            {error && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={pending}
              className="mt-5 w-full bg-teal-500 text-white hover:bg-teal-400"
              size="lg"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-[13px] text-slate-600">
            New to Aquifert?{" "}
            <Link to="/register" className="font-semibold text-navy-700 underline-offset-2 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden w-1/2 overflow-hidden bg-navy-900 lg:block">
        <img
          src="/media/hero-ship-containers.jpg"
          alt="Container ship loaded with fertiliser cargo at port"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-navy-950/45" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-12">
          <h2 className="max-w-md text-3xl font-bold leading-tight text-white">
            Knowledge | <span className="text-teal-300">Fertiliser</span> | Delivered
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
            Aquifert connects clients to the global fertiliser market through intelligent market analysis and reliable fertiliser sourcing.
          </p>
          <p className="mt-8 text-[11px] text-white/40">© {new Date().getFullYear()} Aquifert Ltd · London</p>
        </div>
      </div>
    </div>
  );
}
