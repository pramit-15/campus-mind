"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { GoogleLogo, ShieldCheck } from "@phosphor-icons/react";

interface SignInCardProps {
  googleEnabled: boolean;
  previewEnabled: boolean;
  callbackUrl?: string;
}

const PREVIEW_ACCOUNTS = [
  { email: "kabir.sahu@bitdurg.ac.in", name: "Kabir Sahu", label: "Student · IT Sem 5" },
  { email: "rohan.deshmukh@bitdurg.ac.in", name: "Rohan Deshmukh", label: "Moderator · IT & CSE Sem 7" },
  { email: "pramitshrivastav15@gmail.com", name: "Pramit Shrivastav", label: "Admin · Full access" },
];

export function SignInCard({
  googleEnabled,
  previewEnabled,
  callbackUrl = "/upload",
}: SignInCardProps) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handlePreviewLogin = async (acctEmail: string, acctName: string) => {
    setLoading(true);
    await signIn("campus-preview", {
      email: acctEmail,
      name: acctName,
      callbackUrl,
    });
  };

  return (
    <div className="surface-card mx-auto max-w-md space-y-5 p-6 sm:p-7">
      <div className="space-y-1.5">
        <div className="inline-flex h-9 w-9 items-center justify-center rounded-md" style={{ background: "var(--surface-hover)" }}>
          <ShieldCheck size={18} weight="bold" />
        </div>
        <h1
          className="text-2xl font-normal tracking-[-0.02em]"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text-strong)" }}
        >
          Sign in to contribute
        </h1>
        <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
          You never need an account to browse, search, or download. Signing in is only required to
          upload, report, or request material so every action stays accountable.
        </p>
      </div>

      {googleEnabled ? (
        <button
          type="button"
          onClick={() => signIn("google", { callbackUrl })}
          className="btn-primary flex h-10 w-full items-center justify-center gap-2 text-sm font-medium"
        >
          <GoogleLogo size={16} weight="bold" />
          Continue with Google
        </button>
      ) : previewEnabled ? (
        <div className="space-y-4">
          <div className="rounded-md border p-3 text-[11px]" style={{ borderColor: "var(--border)", background: "var(--surface-subtle)", color: "var(--text-muted)" }}>
            Local preview mode: add <code className="font-mono">AUTH_GOOGLE_ID</code> and{" "}
            <code className="font-mono">AUTH_GOOGLE_SECRET</code> on Vercel to enable live Google
            OAuth. For now, pick a test role or enter an email:
          </div>

          <div className="space-y-1.5">
            {PREVIEW_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={loading}
                onClick={() => handlePreviewLogin(acct.email, acct.name)}
                className="btn-secondary flex w-full items-center justify-between px-3 py-2 text-left text-xs disabled:opacity-50"
              >
                <span className="font-medium" style={{ color: "var(--text-strong)" }}>
                  {acct.name}
                </span>
                <span className="font-mono text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {acct.label}
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handlePreviewLogin(email, name);
            }}
            className="space-y-2 border-t pt-4"
            style={{ borderColor: "var(--border)" }}
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display name"
              className="input-field h-9 w-full px-3 text-xs"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.name@bitdurg.ac.in"
              className="input-field h-9 w-full px-3 text-xs"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-primary h-9 w-full text-xs font-medium disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Continue with email (preview)"}
            </button>
          </form>
        </div>
      ) : (
        <div
          className="rounded-md border p-3 text-xs leading-relaxed"
          style={{ borderColor: "var(--border)", background: "var(--surface-subtle)", color: "var(--text-muted)" }}
        >
          Google sign-in is not configured on this deployment yet. Browsing and downloading stay
          open, and sign-in will appear once <code className="font-mono">AUTH_GOOGLE_ID</code> and{" "}
          <code className="font-mono">AUTH_GOOGLE_SECRET</code> are added in Vercel.
        </div>
      )}
    </div>
  );
}
