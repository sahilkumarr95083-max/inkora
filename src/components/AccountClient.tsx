"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, LogOut, Package, User } from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { useLanguage } from "./LanguageProvider";
import { STATUS_LABELS } from "@/lib/i18n";
import { formatINR } from "@/lib/pricing";
import type { BusinessSettings, OrderRecord, UserProfile } from "@/lib/types";

export function AccountClient({
  settings,
  initialUser,
}: {
  settings: BusinessSettings;
  initialUser: UserProfile | null;
}) {
  const { lang, t } = useLanguage();
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [tab, setTab] = useState<"orders" | "profile">("orders");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Auth form
  const [fullName, setFullName] = useState(initialUser?.fullName ?? "");
  const [email, setEmail] = useState(initialUser?.email ?? "");
  const [mobile, setMobile] = useState(initialUser?.mobile ?? "");
  const [password, setPassword] = useState("");
  const [dept, setDept] = useState(initialUser?.collegeDepartment ?? "");
  const [semester, setSemester] = useState(initialUser?.yearSemester ?? "");

  const loadOrders = async () => {
    const res = await fetch("/api/orders");
    if (res.ok) {
      const json = await res.json();
      setOrders(json.orders ?? []);
    }
  };

  useEffect(() => {
    if (user && user.role === "customer") {
      void loadOrders();
    }
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email, password }
          : {
              fullName,
              email,
              mobile,
              password,
              collegeDepartment: dept,
              yearSemester: semester,
            };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Authentication failed");
        return;
      }
      setUser(json.user);
      setFullName(json.user.fullName);
      setMobile(json.user.mobile ?? "");
      setDept(json.user.collegeDepartment ?? "");
      setSemester(json.user.yearSemester ?? "");
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          mobile,
          collegeDepartment: dept,
          yearSemester: semester,
          preferredLang: lang,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to update profile");
        return;
      }
      setUser(json.user);
      setNotice("Profile updated successfully.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrders([]);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
      <Navbar minimal />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#111827]">
              {t.account.title}
            </h1>
            <p className="mt-1 text-sm text-[#525866]">{t.account.subtitle}</p>
          </div>
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.account.logout}
            </button>
          )}
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="mt-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {!user ? (
          <div className="mx-auto mt-8 max-w-md rounded-3xl border border-[#E7E2D7] bg-white p-7 shadow-sm">
            <div className="grid grid-cols-2 rounded-full border border-[#E7E2D7] bg-[#FAF8F4] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`rounded-full py-2 ${
                  authMode === "login" ? "bg-[#111827] text-white" : "text-[#525866]"
                }`}
              >
                {t.account.loginTab}
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`rounded-full py-2 ${
                  authMode === "register" ? "bg-[#111827] text-white" : "text-[#525866]"
                }`}
              >
                {t.account.registerTab}
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3.5">
              {authMode === "register" && (
                <>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit Mobile Number"
                    className="w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                </>
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
              />
              <input
                type="password"
                required
                minLength={authMode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  authMode === "register" ? "Password (min 8 characters)" : "Password"
                }
                className="w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#111827] py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
              >
                {busy
                  ? "Please wait..."
                  : authMode === "login"
                  ? t.account.loginTab
                  : t.account.registerTab}
              </button>
            </form>
            <p className="mt-4 text-center text-xs text-[#525866]">
              Just want to order once?{" "}
              <Link href="/order" className="font-semibold text-[#1E3A8A] hover:underline">
                Use Guest Checkout
              </Link>
            </p>
          </div>
        ) : (
          <div className="mt-8">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab("orders")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                  tab === "orders"
                    ? "bg-[#111827] text-white"
                    : "border border-[#E7E2D7] bg-white text-[#525866]"
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                {t.account.ordersTab}
              </button>
              <button
                type="button"
                onClick={() => setTab("profile")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                  tab === "profile"
                    ? "bg-[#111827] text-white"
                    : "border border-[#E7E2D7] bg-white text-[#525866]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                {t.account.profileTab}
              </button>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="ml-auto inline-flex items-center rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white"
                >
                  Open Admin Dashboard →
                </Link>
              )}
            </div>

            {tab === "orders" && (
              <div className="mt-6 space-y-3">
                {orders.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-[#D5CEBF] bg-white p-10 text-center">
                    <p className="text-sm text-[#525866]">{t.account.noOrders}</p>
                    <Link
                      href="/order"
                      className="mt-4 inline-flex rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      {t.nav.orderNow}
                    </Link>
                  </div>
                ) : (
                  orders.map((o) => {
                    const sm = STATUS_LABELS[o.status];
                    return (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E2D7] bg-white p-5"
                      >
                        <div>
                          <p className="font-mono text-xs font-semibold text-[#1E3A8A]">
                            {o.orderCode}
                          </p>
                          <h3 className="mt-0.5 font-semibold text-[#111827]">
                            {o.title}
                          </h3>
                          <p className="text-xs text-[#525866]">
                            {o.subject} • Deadline: {o.deadline} • Total:{" "}
                            {formatINR(o.finalPrice ?? o.estimatedPrice)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold ${sm.color}`}
                          >
                            {lang === "hi" ? sm.hi : sm.en}
                          </span>
                          <Link
                            href={`/track?code=${encodeURIComponent(o.orderCode)}&mobile=${encodeURIComponent(o.mobile)}`}
                            className="rounded-full border border-[#111827] px-3.5 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#111827] hover:text-white"
                          >
                            Track
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === "profile" && (
              <form
                onSubmit={handleProfileSave}
                className="mt-6 max-w-lg space-y-4 rounded-3xl border border-[#E7E2D7] bg-white p-6"
              >
                <label className="block">
                  <span className="text-xs font-semibold">Full Name</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">Mobile Number</span>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">Department / Course</span>
                  <input
                    type="text"
                    value={dept}
                    onChange={(e) => setDept(e.target.value)}
                    placeholder="e.g. B.Sc. Computer Science"
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold">Year / Semester</span>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="e.g. 2nd Year, Sem 4"
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  {busy ? "Saving..." : "Save Profile"}
                </button>
              </form>
            )}
          </div>
        )}
      </main>
      <Footer
        whatsappNumber={settings.whatsappNumber}
        campusName={settings.campusName}
        contactEmail={settings.contactEmail}
      />
    </div>
  );
}
