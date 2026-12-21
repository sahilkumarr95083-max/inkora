"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Package,
  Star,
  Tag,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { InkoraLogo } from "../InkoraLogo";
import { AdminOrdersTab } from "./AdminOrdersTab";
import { AdminPricingTab } from "./AdminPricingTab";
import { PAYMENT_STATUS_LABELS } from "@/lib/i18n";
import { formatINR } from "@/lib/pricing";
import type {
  AdminOverviewStats,
  BusinessSettings,
  ExpenseRecord,
  NotificationLogRecord,
  PaymentRecord,
  PickupLocation,
  PricingPackage,
  ReviewRecord,
  ServiceItem,
  UserProfile,
} from "@/lib/types";

type AdminTab = "overview" | "orders" | "payments" | "pricing" | "business" | "reviews";

export function AdminDashboardClient({
  adminUser,
}: {
  adminUser: UserProfile;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [notifications, setNotifications] = useState<NotificationLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [locations, setLocations] = useState<PickupLocation[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [customers, setCustomers] = useState<
    Array<UserProfile & { orderCount: number; totalSpent: number }>
  >([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [expForm, setExpForm] = useState({
    category: "Paper",
    description: "",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const loadAll = async () => {
    const [ovRes, pyRes, prRes, exRes, cuRes, rvRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch("/api/admin/payments"),
      fetch("/api/admin/pricing"),
      fetch("/api/admin/expenses"),
      fetch("/api/admin/customers"),
      fetch("/api/admin/reviews"),
    ]);
    if (ovRes.ok) {
      const ov = await ovRes.json();
      setStats(ov.stats);
      setNotifications(ov.notifications ?? []);
    }
    if (pyRes.ok) {
      const py = await pyRes.json();
      setPayments(py.payments ?? []);
    }
    if (prRes.ok) {
      const pr = await prRes.json();
      setSettings(pr.settings);
      setServices(pr.services ?? []);
      setPackages(pr.packages ?? []);
      setLocations(pr.locations ?? []);
    }
    if (exRes.ok) {
      const ex = await exRes.json();
      setExpenses(ex.expenses ?? []);
    }
    if (cuRes.ok) {
      const cu = await cuRes.json();
      setCustomers(cu.customers ?? []);
    }
    if (rvRes.ok) {
      const rv = await rvRes.json();
      setReviews(rv.reviews ?? []);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const handlePaymentDecision = async (paymentId: string, action: "verify" | "reject") => {
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        paymentId,
        note:
          action === "verify"
            ? "Manually verified by admin."
            : "Payment proof rejected by admin.",
      }),
    });
    if (res.ok) await loadAll();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...expForm,
        amount: Number(expForm.amount),
      }),
    });
    if (res.ok) {
      setExpForm({ ...expForm, description: "", amount: "" });
      await loadAll();
    }
  };

  const handleDeleteExpense = async (id: string) => {
    const res = await fetch(`/api/admin/expenses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) await loadAll();
  };

  const handleReviewDecision = async (id: string, status: "approved" | "rejected") => {
    const res = await fetch("/api/admin/reviews", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) await loadAll();
  };

  const handleDeleteReview = async (id: string) => {
    const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) await loadAll();
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "orders", label: "Orders", icon: Package, badge: stats?.pendingOrders },
    { id: "payments", label: "Payments", icon: Wallet, badge: stats?.pendingProofsCount },
    { id: "pricing", label: "Pricing & Campus", icon: Tag },
    { id: "business", label: "Expenses & Reports", icon: BarChart3 },
    { id: "reviews", label: "Reviews", icon: Star, badge: stats?.pendingReviewsCount },
  ];

  const maxMonthlyValue = Math.max(
    1,
    ...(stats?.monthlyStats.flatMap((m) => [m.revenue, m.expenses]) ?? [100])
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E7E2D7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/">
              <InkoraLogo />
            </Link>
            <span className="hidden rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#1E3A8A] border border-blue-200 sm:inline-flex">
              Admin Console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#525866] sm:inline">{adminUser.email}</span>
            <Link href="/" className="text-xs font-semibold text-[#1E3A8A] hover:underline">
              View Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#111827] text-white"
                    : "text-[#525866] hover:bg-[#FAF8F4] hover:text-[#111827]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.badge != null && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? "bg-amber-400 text-[#111827]" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* 1. OVERVIEW */}
        {tab === "overview" && stats && (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard label="Total Orders" value={String(stats.totalOrders)} sub={`${stats.pendingOrders} pending • ${stats.completedOrders} completed`} />
              <KpiCard label="Total Verified Revenue" value={formatINR(stats.totalRevenue)} sub={`Refunds: ${formatINR(stats.totalRefunds)}`} tone="emerald" />
              <KpiCard label="Pending Payments" value={formatINR(stats.pendingPaymentsAmount)} sub={`${stats.pendingProofsCount} proof(s) awaiting manual check`} tone="amber" />
              <KpiCard label="Net Profit" value={formatINR(stats.netProfit)} sub={`Expenses: ${formatINR(stats.totalExpenses)}`} tone="indigo" />
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 lg:col-span-7">
                <h2 className="font-serif text-xl font-semibold text-[#111827]">
                  6-Month Revenue vs Expenses
                </h2>
                <div className="mt-6 grid grid-cols-6 gap-3 items-end h-48">
                  {stats.monthlyStats.map((m) => (
                    <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <div className="flex items-end gap-1 h-36 w-full justify-center">
                        <div
                          title={`Revenue: ${formatINR(m.revenue)}`}
                          className="w-3.5 rounded-t bg-[#1E3A8A]"
                          style={{ height: `${Math.max(4, (m.revenue / maxMonthlyValue) * 100)}%` }}
                        />
                        <div
                          title={`Expenses: ${formatINR(m.expenses)}`}
                          className="w-3.5 rounded-t bg-amber-400"
                          style={{ height: `${Math.max(4, (m.expenses / maxMonthlyValue) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-[#525866]">{m.month.slice(5)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-4 text-[11px] text-[#525866]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded bg-[#1E3A8A]" /> Revenue
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded bg-amber-400" /> Expenses
                  </span>
                </div>
              </div>

              <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 lg:col-span-5">
                <h2 className="font-serif text-xl font-semibold text-[#111827]">
                  WhatsApp Notifications Log
                </h2>
                <p className="mt-1 text-[11px] text-[#525866]">
                  Click-to-chat mode active (manual send). Structured for WhatsApp Business API upgrade later.
                </p>
                <div className="mt-4 space-y-2 max-h-56 overflow-y-auto text-xs">
                  {notifications.length === 0 ? (
                    <p className="text-[#525866]">No notifications prepared yet.</p>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <div key={n.id} className="rounded-xl border border-[#E7E2D7] bg-[#FAF8F4] p-2.5">
                        <div className="flex justify-between font-semibold">
                          <span className="font-mono text-[#1E3A8A]">{n.orderCode}</span>
                          <span className="text-[10px] uppercase text-[#525866]">{n.eventType}</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-[#525866]">{n.recipient}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. ORDERS */}
        {tab === "orders" && (
          <AdminOrdersTab locations={locations} onMutated={loadAll} />
        )}

        {/* 3. PAYMENTS */}
        {tab === "payments" && (
          <div className="rounded-3xl border border-[#E7E2D7] bg-white overflow-hidden shadow-sm">
            <div className="border-b border-[#E7E2D7] px-6 py-4">
              <h2 className="font-serif text-xl font-semibold text-[#111827]">
                Manual Payment Verification & History
              </h2>
              <p className="text-xs text-[#525866]">
                Every uploaded screenshot remains pending until you verify it manually.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-[#E7E2D7] bg-[#FAF8F4] font-semibold uppercase tracking-wider text-[#525866]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Method / Kind</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">UTR / Proof</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Manual Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E2D7]">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#525866]">
                        No payment submissions yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((py) => (
                      <tr key={py.id}>
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold text-[#1E3A8A]">{py.orderCode}</p>
                          <p className="text-[11px] text-[#525866]">{py.customerName}</p>
                        </td>
                        <td className="px-4 py-3">{py.method} • {py.kind}</td>
                        <td className="px-4 py-3 font-bold">{formatINR(py.amount)}</td>
                        <td className="px-4 py-3">
                          {py.transactionRef && <p className="font-mono text-[11px]">{py.transactionRef}</p>}
                          {py.proofFileId && (
                            <a
                              href={`/api/files/${py.proofFileId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#1E3A8A] hover:underline"
                            >
                              View Screenshot <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${PAYMENT_STATUS_LABELS[py.status].color}`}>
                            {py.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {py.status === "pending" ? (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePaymentDecision(py.id, "verify")}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
                              >
                                <Check className="h-3 w-3" /> Verify
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePaymentDecision(py.id, "reject")}
                                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700"
                              >
                                <X className="h-3 w-3" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#525866]">{py.note}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. PRICING & CAMPUS */}
        {tab === "pricing" && settings && (
          <AdminPricingTab
            settings={settings}
            services={services}
            packages={packages}
            locations={locations}
            onReload={loadAll}
          />
        )}

        {/* 5. EXPENSES, REPORTS & CUSTOMERS */}
        {tab === "business" && stats && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-3 text-xs">
                <div className="rounded-2xl border border-[#E7E2D7] bg-white px-4 py-2.5">
                  <span className="text-[#525866]">Revenue: </span>
                  <strong className="text-emerald-700">{formatINR(stats.totalRevenue)}</strong>
                </div>
                <div className="rounded-2xl border border-[#E7E2D7] bg-white px-4 py-2.5">
                  <span className="text-[#525866]">Expenses: </span>
                  <strong className="text-rose-700">{formatINR(stats.totalExpenses)}</strong>
                </div>
                <div className="rounded-2xl border border-[#E7E2D7] bg-white px-4 py-2.5">
                  <span className="text-[#525866]">Profit: </span>
                  <strong className="text-[#1E3A8A]">{formatINR(stats.netProfit)}</strong>
                </div>
              </div>
              <div className="flex gap-2">
                <a
                  href="/api/admin/expenses?format=csv&report=orders"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#111827] bg-white px-4 py-2 text-xs font-semibold text-[#111827]"
                >
                  <Download className="h-3.5 w-3.5" /> Export Orders CSV
                </a>
                <a
                  href="/api/admin/expenses?format=csv"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" /> Export Expenses CSV
                </a>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddExpense}
                className="rounded-3xl border border-[#E7E2D7] bg-white p-6 space-y-3 lg:col-span-5 text-xs"
              >
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
                  <IndianRupee className="h-4 w-4 text-[#1E3A8A]" />
                  Record Expense
                </h2>
                <select
                  value={expForm.category}
                  onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                  className="w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                >
                  <option value="Paper">Paper</option>
                  <option value="Pens & Ink">Pens & Ink</option>
                  <option value="Printing">Printing</option>
                  <option value="Files & Covers">Files & Covers</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  required
                  placeholder="Description (e.g. 500 A4 ruled sheets bundle)"
                  value={expForm.description}
                  onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                  className="w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Amount ₹"
                    value={expForm.amount}
                    onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                    className="rounded-xl border border-[#D8D2C5] px-3 py-2"
                  />
                  <input
                    required
                    type="date"
                    value={expForm.expenseDate}
                    onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })}
                    className="rounded-xl border border-[#D8D2C5] px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#111827] py-2.5 font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  Add Expense
                </button>
              </form>

              <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 lg:col-span-7">
                <h2 className="font-serif text-xl font-semibold text-[#111827]">
                  Expense Ledger
                </h2>
                <div className="mt-4 space-y-2 max-h-72 overflow-y-auto text-xs">
                  {expenses.length === 0 ? (
                    <p className="text-[#525866]">No expenses recorded yet.</p>
                  ) : (
                    expenses.map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between rounded-xl border border-[#E7E2D7] bg-[#FAF8F4]/70 px-3.5 py-2.5">
                        <div>
                          <p className="font-semibold text-[#111827]">{ex.description}</p>
                          <p className="text-[11px] text-[#525866]">{ex.category} • {ex.expenseDate}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-rose-700">{formatINR(ex.amount)}</span>
                          <button type="button" onClick={() => handleDeleteExpense(ex.id)} className="text-slate-400 hover:text-rose-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Registered Customers */}
            <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
              <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
                <Users className="h-4 w-4 text-[#1E3A8A]" />
                Registered Customers ({customers.length})
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="border-b border-[#E7E2D7] bg-[#FAF8F4] font-semibold uppercase text-[#525866]">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Mobile</th>
                      <th className="px-4 py-2.5">Orders</th>
                      <th className="px-4 py-2.5">Verified Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E2D7]">
                    {customers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-[#525866]">
                          No registered customers yet (guest orders are listed under Orders).
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-semibold">{c.fullName}</td>
                          <td className="px-4 py-2.5">{c.email}</td>
                          <td className="px-4 py-2.5">{c.mobile ?? "—"}</td>
                          <td className="px-4 py-2.5">{c.orderCount}</td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-700">
                            {formatINR(c.totalSpent)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 6. REVIEWS */}
        {tab === "reviews" && (
          <div className="space-y-3">
            {reviews.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#D5CEBF] bg-white p-10 text-center text-sm text-[#525866]">
                No customer reviews submitted yet. Only verified customers on completed/delivered orders can review.
              </div>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#E7E2D7] bg-white p-5"
                >
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#1E3A8A]">{r.orderCode}</span>
                      <span className="font-semibold text-[#111827]">{r.customerName}</span>
                      <span className="text-amber-500">{"★".repeat(r.rating)}</span>
                      <span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#111827]">“{r.comment}”</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    {r.status !== "approved" && (
                      <button
                        type="button"
                        onClick={() => handleReviewDecision(r.id, "approved")}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {r.status !== "rejected" && (
                      <button
                        type="button"
                        onClick={() => handleReviewDecision(r.id, "rejected")}
                        className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(r.id)}
                      className="rounded-full border border-[#E7E2D7] p-1.5 text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone = "dark",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "dark" | "emerald" | "amber" | "indigo";
}) {
  const valueClass =
    tone === "emerald"
      ? "text-emerald-700"
      : tone === "amber"
      ? "text-amber-700"
      : tone === "indigo"
      ? "text-[#1E3A8A]"
      : "text-[#111827]";
  return (
    <div className="rounded-3xl border border-[#E7E2D7] bg-white p-5 shadow-xs">
      <p className="text-xs font-medium text-[#525866]">{label}</p>
      <p className={`mt-1.5 font-serif text-3xl font-bold ${valueClass}`}>{value}</p>
      <p className="mt-1 text-[11px] text-[#525866]">{sub}</p>
    </div>
  );
}
