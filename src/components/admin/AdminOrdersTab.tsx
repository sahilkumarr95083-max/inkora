"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  MessageCircle,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/i18n";
import { formatINR } from "@/lib/pricing";
import type { OrderDetail, OrderRecord, OrderStatus, PickupLocation, RefundStatus } from "@/lib/types";

const ALL_STATUSES: OrderStatus[] = [
  "received",
  "accepted",
  "in_progress",
  "completed",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

export function AdminOrdersTab({
  locations,
  onMutated,
}: {
  locations: PickupLocation[];
  onMutated: () => void;
}) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [detailWaUrl, setDetailWaUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // Edit fields
  const [editStatus, setEditStatus] = useState<OrderStatus>("received");
  const [statusNote, setStatusNote] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [pickupId, setPickupId] = useState("");
  const [finalPrice, setFinalPrice] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [refundStatus, setRefundStatus] = useState<RefundStatus>("none");
  const [refundAmount, setRefundAmount] = useState("0");
  const [refundNote, setRefundNote] = useState("");

  // Record cash
  const [cashAmount, setCashAmount] = useState("");
  const [cashKind, setCashKind] = useState<"advance" | "balance" | "full">("advance");

  const loadOrders = async () => {
    const res = await fetch(
      `/api/admin/orders?status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`
    );
    if (res.ok) {
      const json = await res.json();
      setOrders(json.orders ?? []);
    }
  };

  useEffect(() => {
    void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const openOrder = async (id: string) => {
    setSelectedId(id);
    setNotice("");
    const res = await fetch(`/api/admin/orders/${id}`);
    if (res.ok) {
      const json = await res.json();
      const o = json.order as OrderDetail;
      setDetail(o);
      setDetailWaUrl(json.whatsappUrl ?? "");
      setEditStatus(o.status);
      setDeliveryNote(o.deliveryNote ?? "");
      setPickupId(o.pickupLocationId ?? "");
      setFinalPrice(o.finalPrice != null ? String(o.finalPrice) : "");
      setOverrideReason(o.priceOverrideReason ?? "");
      setAdminNotes(o.adminNotes ?? "");
      setRefundStatus(o.refundStatus);
      setRefundAmount(String(o.refundAmount ?? 0));
      setRefundNote(o.refundNote ?? "");
      setStatusNote("");
      setCashAmount(String(o.balanceDue > 0 ? o.balanceDue : ""));
    }
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          statusNote: statusNote.trim() || undefined,
          deliveryNote,
          pickupLocationId: pickupId || undefined,
          finalPrice: finalPrice.trim() !== "" ? Number(finalPrice) : null,
          priceOverrideReason: overrideReason,
          adminNotes,
          refundStatus,
          refundAmount: Number(refundAmount || 0),
          refundNote,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setDetail(json.order);
        setDetailWaUrl(json.whatsappUrl ?? "");
        setStatusNote("");
        setNotice("Order updated successfully.");
        await loadOrders();
        onMutated();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleQuickCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !cashAmount || Number(cashAmount) <= 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_cash",
          orderId: detail.id,
          kind: cashKind,
          amount: Number(cashAmount),
          note: `Cash ${cashKind} recorded from order detail.`,
        }),
      });
      if (res.ok) {
        setNotice("Cash payment recorded & verified.");
        await openOrder(detail.id);
        await loadOrders();
        onMutated();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E7E2D7] bg-white p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadOrders();
          }}
          className="flex flex-1 items-center gap-2 min-w-[220px]"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, name, mobile, subject..."
              className="w-full rounded-xl border border-[#D8D2C5] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#1E3A8A]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#111827] px-4 py-2 text-xs font-semibold text-white"
          >
            Search
          </button>
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#D8D2C5] bg-white px-3 py-2 text-xs font-semibold outline-none"
        >
          <option value="all">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s].en}
            </option>
          ))}
        </select>
      </div>

      {/* Orders table */}
      <div className="overflow-hidden rounded-3xl border border-[#E7E2D7] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[#E7E2D7] bg-[#FAF8F4] font-semibold uppercase tracking-wider text-[#525866]">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Service / Topic</th>
                <th className="px-4 py-3">Deadline</th>
                <th className="px-4 py-3">Total / Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2D7]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#525866]">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const sm = STATUS_LABELS[o.status];
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF8F4]/60">
                      <td className="px-4 py-3 font-mono font-semibold text-[#1E3A8A]">
                        {o.orderCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111827]">{o.customerName}</p>
                        <p className="text-[11px] text-[#525866]">{o.mobile}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#111827]">{o.serviceNameEn}</p>
                        <p className="max-w-[200px] truncate text-[11px] text-[#525866]">
                          {o.subject}: {o.title}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#525866]">{o.deadline}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111827]">
                          {formatINR(o.finalPrice ?? o.estimatedPrice)}
                        </p>
                        <p className="text-[11px] text-amber-800">
                          Due: {formatINR(o.balanceDue)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${sm.color}`}>
                          {sm.en}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openOrder(o.id)}
                          className="rounded-full border border-[#111827] px-3 py-1 font-semibold text-[#111827] hover:bg-[#111827] hover:text-white"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal / Drawer */}
      {selectedId && detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E7E2D7] pb-4">
              <div>
                <p className="font-mono text-xs font-bold text-[#1E3A8A]">{detail.orderCode}</p>
                <h3 className="font-serif text-2xl font-semibold text-[#111827]">
                  {detail.title}
                </h3>
                <p className="text-xs text-[#525866]">
                  {detail.customerName} • {detail.mobile} • {detail.subject} •{" "}
                  {detail.contentOption === "research_support" ? "Research & Support" : "Own Content"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="rounded-full border border-[#E7E2D7] p-2 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {notice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>{notice}</span>
              </div>
            )}

            <div className="mt-5 grid gap-6 md:grid-cols-12">
              <form onSubmit={handleSaveOrder} className="space-y-4 md:col-span-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-semibold">Order Status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                      className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s].en}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold">Pickup Location</span>
                    <select
                      value={pickupId}
                      onChange={(e) => setPickupId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                    >
                      {locations.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.nameEn}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs">
                  <span className="font-semibold">Status Timeline Note (visible to customer)</span>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="e.g. Accepted! Starting writing tomorrow morning."
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-semibold">Campus Delivery Note</span>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder="e.g. Ready for pickup at Main Library Gate at 4:00 PM."
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-semibold">
                      Final Price / Custom Quote (Est: {formatINR(detail.estimatedPrice)})
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={finalPrice}
                      onChange={(e) => setFinalPrice(e.target.value)}
                      placeholder="Leave blank to keep estimate"
                      className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-semibold">Quote / Override Reason</span>
                    <input
                      type="text"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="e.g. 2 extra labeled diagrams"
                      className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                    />
                  </label>
                </div>

                {/* Refund record */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-950">
                    Cancellation & Refund Decision
                    {detail.cancellationReason ? ` — Reason: "${detail.cancellationReason}"` : ""}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      value={refundStatus}
                      onChange={(e) => setRefundStatus(e.target.value as RefundStatus)}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="none">None</option>
                      <option value="requested">Requested</option>
                      <option value="approved">Approved (Full)</option>
                      <option value="partial">Partial Refund</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      placeholder="Refund Amount (₹)"
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={refundNote}
                    onChange={(e) => setRefundNote(e.target.value)}
                    placeholder="Refund note (e.g. Deducted ₹40 for A4 sheets & 3 pages completed)"
                    className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <label className="block text-xs">
                  <span className="font-semibold">Internal Admin Notes (private)</span>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                  >
                    {busy ? "Saving..." : "Save Order Updates"}
                  </button>
                  {detailWaUrl && (
                    <a
                      href={detailWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send WhatsApp Update
                    </a>
                  )}
                </div>
              </form>

              <div className="space-y-4 md:col-span-5">
                {/* Summary */}
                <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-4 text-xs space-y-1.5">
                  <p>
                    <strong>Estimated:</strong> {formatINR(detail.estimatedPrice)}
                  </p>
                  <p>
                    <strong>Final:</strong>{" "}
                    {detail.finalPrice != null ? formatINR(detail.finalPrice) : "Same as estimate"}
                  </p>
                  <p>
                    <strong>Verified Paid:</strong>{" "}
                    <span className="text-emerald-700 font-bold">
                      {formatINR(detail.amountPaidVerified)}
                    </span>
                  </p>
                  <p>
                    <strong>Balance Due:</strong>{" "}
                    <span className="text-[#1E3A8A] font-bold">{formatINR(detail.balanceDue)}</span>
                  </p>
                  {detail.additionalInstructions && (
                    <p className="pt-2 border-t border-[#E7E2D7] text-[#525866]">
                      <strong>Instructions:</strong> {detail.additionalInstructions}
                    </p>
                  )}
                </div>

                {/* Record Cash Payment */}
                <form
                  onSubmit={handleQuickCash}
                  className="rounded-2xl border border-[#E7E2D7] bg-white p-4 space-y-2.5"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                    <Wallet className="h-3.5 w-3.5 text-[#1E3A8A]" />
                    Record Cash Payment
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      placeholder="Amount ₹"
                      className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={cashKind}
                      onChange={(e) => setCashKind(e.target.value as "advance" | "balance" | "full")}
                      className="rounded-lg border border-[#D8D2C5] px-2 py-1.5 text-xs"
                    >
                      <option value="advance">Advance</option>
                      <option value="balance">Balance</option>
                      <option value="full">Full</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Record Verified Cash
                  </button>
                </form>

                {/* Files */}
                <div className="rounded-2xl border border-[#E7E2D7] bg-white p-4">
                  <p className="text-xs font-semibold text-[#111827]">Uploaded Files ({detail.files.length})</p>
                  {detail.files.length === 0 ? (
                    <p className="mt-1 text-[11px] text-[#525866]">No files uploaded.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {detail.files.map((f) => (
                        <li key={f.id}>
                          <a
                            href={`/api/files/${f.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-lg border border-[#E7E2D7] px-2.5 py-1.5 hover:bg-[#FAF8F4]"
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <FileText className="h-3.5 w-3.5 text-[#1E3A8A]" />
                              {f.originalName} ({f.purpose === "payment_proof" ? "Proof" : "Input"})
                            </span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Payments on this order */}
                <div className="rounded-2xl border border-[#E7E2D7] bg-white p-4">
                  <p className="text-xs font-semibold text-[#111827]">Payments ({detail.payments.length})</p>
                  <div className="mt-2 space-y-1.5 text-[11px]">
                    {detail.payments.map((py) => (
                      <div key={py.id} className="rounded-lg border border-[#E7E2D7] p-2">
                        <div className="flex justify-between font-semibold">
                          <span>{formatINR(py.amount)} ({py.method})</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] ${PAYMENT_STATUS_LABELS[py.status].color}`}>
                            {py.status}
                          </span>
                        </div>
                        {py.transactionRef && <p>UTR: {py.transactionRef}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
