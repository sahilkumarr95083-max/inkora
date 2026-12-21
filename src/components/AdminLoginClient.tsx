"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { InkoraLogo } from "./InkoraLogo";

export function AdminLoginClient({ hasAdmin }: { hasAdmin: boolean }) {
  const router = useRouter();
  const [setupMode] = useState(!hasAdmin);
  const [fullName, setFullName] = useState("Inkora Admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const endpoint = setupMode ? "/api/admin/setup" : "/api/auth/login";
      const payload = setupMode
        ? { fullName, email, password }
        : { email, password, requireAdmin: true };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Sign in failed");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#E7E2D7] bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <InkoraLogo />
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#1E3A8A] border border-blue-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </span>
        </div>

        <h1 className="mt-6 font-serif text-2xl font-semibold text-[#111827]">
          {setupMode ? "Create First Admin Account" : "Admin Dashboard Sign In"}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
          {setupMode
            ? "No administrator exists yet. Set up your secure admin email and password now. This setup screen permanently locks right after creation."
            : "Sign in with your administrator email and password to manage orders, payments, pricing, and reports."}
        </p>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {setupMode && (
            <label className="block">
              <span className="text-xs font-semibold text-[#111827]">Admin Name</span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
              />
            </label>
          )}
          <label className="block">
            <span className="text-xs font-semibold text-[#111827]">Admin Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@inkora.local"
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#111827]">Password</span>
            <input
              type="password"
              required
              minLength={setupMode ? 8 : 1}
              autoComplete={setupMode ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={setupMode ? "Minimum 8 characters" : "Enter password"}
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-[#111827] py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
          >
            {busy
              ? "Please wait..."
              : setupMode
              ? "Create Admin & Open Dashboard"
              : "Sign In to Admin Dashboard"}
          </button>
        </form>

        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#525866] hover:text-[#111827]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Inkora homepage
        </Link>
      </div>
    </div>
  );
}
