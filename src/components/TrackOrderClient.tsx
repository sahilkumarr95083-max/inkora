"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  MessageCircle,
  Search,
  Star,
  Upload,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { useLanguage } from "./LanguageProvider";
import { PAYMENT_STATUS_LABELS, STATUS_LABELS } from "@/lib/i18n";
import { formatINR } from "@/lib/pricing";
import type { BusinessSettings, OrderDetail } from "@/lib/types";

interface TrackResponse {
  order: Omit<OrderDetail, "adminNotes">;
  upiLink: string | null;
  upiQrDataUrl: string | null;
  upiId: string;
  whatsappUrl: string;
}

export function TrackOrderClient({
  settings,
  initialCode = "",
  initialMobile = "",
}: {
  settings: BusinessSettings;
  initialCode?: string;
  initialMobile?: string;
}) {
  const { lang, t } = useLanguage();
  const [orderCode, setOrderCode] = useState(initialCode);
  const [mobile, setMobile] = useState(initialMobile);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [data, setData] = useState<TrackResponse | null>(null);

  // Payment proof upload
  const [proofAmount, setProofAmount] = useState("");
  const [proofRef, setProofRef] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Cancel request
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const performTrack = async (code: string, mob: string) => {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: code.trim(), mobile: mob.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setData(null);
        setError(json.error || t.track.notFound);
        return;
      }
      setData(json as TrackResponse);
      setProofAmount(String(json.order.balanceDue > 0 ? json.order.balanceDue : ""));
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode && initialMobile) {
      void performTrack(initialCode, initialMobile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performTrack(orderCode, mobile);
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError("");
    setNotice("");
    setUploadingProof(true);
    try {
      const form = new FormData();
      form.append("amount", proofAmount);
      form.append("transactionRef", proofRef);
      form.append("method", data.order.paymentMethod);
      if (proofFile) form.append("proof", proofFile);
      const res = await fetch(
        `/api/orders/${encodeURIComponent(data.order.orderCode)}/payment-proof`,
        { method: "POST", body: form }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not upload proof");
        return;
      }
      setNotice(json.message);
      setProofRef("");
      setProofFile(null);
      await performTrack(data.order.orderCode, data.order.mobile);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError("");
    setNotice("");
    setSubmittingReview(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(data.order.orderCode)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, comment }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not submit review");
        return;
      }
      setNotice(json.message);
      setComment("");
      await performTrack(data.order.orderCode, data.order.mobile);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError("");
    setNotice("");
    setSubmittingCancel(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(data.order.orderCode)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not request cancellation");
        return;
      }
      setNotice(json.message);
      setCancelReason("");
      await performTrack(data.order.orderCode, data.order.mobile);
    } finally {
      setSubmittingCancel(false);
    }
  };

  const order = data?.order;
  const statusMeta = order ? STATUS_LABELS[order.status] : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
      <Navbar minimal />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-[#111827] sm:text-4xl">
          {t.track.pageTitle}
        </h1>
        <p className="mt-1.5 text-sm text-[#525866]">{t.track.pageSubtitle}</p>

        <form
          onSubmit={handleTrackSubmit}
          className="mt-6 grid gap-3 rounded-3xl border border-[#E7E2D7] bg-white p-5 shadow-sm sm:grid-cols-12"
        >
          <label className="sm:col-span-5">
            <span className="text-xs font-semibold text-[#111827]">
              {t.track.orderCodeLabel}
            </span>
            <input
              type="text"
              required
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
              placeholder="INK-2026-00001"
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#1E3A8A]"
            />
          </label>
          <label className="sm:col-span-4">
            <span className="text-xs font-semibold text-[#111827]">
              {t.track.mobileLabel}
            </span>
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="9876543210"
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
            />
          </label>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? t.track.checking : t.track.submitBtn}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {order && statusMeta && data && (
          <div className="mt-8 space-y-6">
            {/* Order Header */}
            <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#1E3A8A]">
                    {order.orderCode}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-[#111827]">
                    {order.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#525866]">
                    {lang === "hi" ? order.serviceNameHi : order.serviceNameEn} •{" "}
                    {order.subject} •{" "}
                    {lang === "hi" ? "अंतिम तिथि" : "Deadline"}: {order.deadline}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${statusMeta.color}`}
                >
                  {lang === "hi" ? statusMeta.hi : statusMeta.en}
                </span>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-3.5">
                  <p className="text-[11px] text-[#525866]">
                    {order.finalPrice != null
                      ? lang === "hi"
                        ? "अंतिम मूल्य"
                        : "Final Price"
                      : lang === "hi"
                      ? "अनुमानित मूल्य"
                      : "Estimated Price"}
                  </p>
                  <p className="mt-0.5 font-serif text-lg font-bold text-[#111827]">
                    {formatINR(order.finalPrice ?? order.estimatedPrice)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-3.5">
                  <p className="text-[11px] text-[#525866]">
                    {lang === "hi" ? "सत्यापित भुगतान" : "Verified Paid"}
                  </p>
                  <p className="mt-0.5 font-serif text-lg font-bold text-emerald-700">
                    {formatINR(order.amountPaidVerified)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-3.5">
                  <p className="text-[11px] text-[#525866]">
                    {lang === "hi" ? "शेष राशि" : "Balance Due"}
                  </p>
                  <p className="mt-0.5 font-serif text-lg font-bold text-[#1E3A8A]">
                    {formatINR(order.balanceDue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-3.5">
                  <p className="flex items-center gap-1 text-[11px] text-[#525866]">
                    <MapPin className="h-3 w-3" />
                    {lang === "hi" ? "पिकअप पॉइंट" : "Pickup"}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#111827]">
                    {lang === "hi"
                      ? order.pickupLocationNameHi
                      : order.pickupLocationNameEn}
                  </p>
                </div>
              </div>

              {order.deliveryNote && (
                <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2.5 text-xs text-blue-900">
                  <strong>{lang === "hi" ? "डिलीवरी सूचना:" : "Delivery Update:"}</strong>{" "}
                  {order.deliveryNote}
                </div>
              )}

              {order.refundStatus !== "none" && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                  <strong>Refund Status:</strong> {order.refundStatus.toUpperCase()}
                  {order.refundAmount > 0 ? ` — ${formatINR(order.refundAmount)}` : ""}
                  {order.refundNote ? ` (${order.refundNote})` : ""}
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={data.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {lang === "hi"
                    ? "इस ऑर्डर के बारे में WhatsApp करें"
                    : "WhatsApp Enquiry About This Order"}
                </a>
              </div>
            </div>

            {/* Timeline + Uploaded Files */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
                <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-[#111827]">
                  <Clock className="h-4 w-4 text-[#1E3A8A]" />
                  {t.track.timeline}
                </h3>
                <ol className="mt-4 space-y-4 border-l-2 border-[#E7E2D7] pl-4">
                  {order.history.map((h) => {
                    const meta = STATUS_LABELS[h.status];
                    return (
                      <li key={h.id} className="relative">
                        <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#1E3A8A]" />
                        <p className="text-xs font-semibold text-[#111827]">
                          {lang === "hi" ? meta.hi : meta.en}
                        </p>
                        <p className="text-xs text-[#525866]">{h.note}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {new Date(h.createdAt).toLocaleString()}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="space-y-6">
                {/* Payment History */}
                <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
                  <h3 className="font-serif text-lg font-semibold text-[#111827]">
                    {t.track.paymentHistory}
                  </h3>
                  {order.payments.length === 0 ? (
                    <p className="mt-3 text-xs text-[#525866]">
                      {lang === "hi"
                        ? "अभी तक कोई भुगतान रिकॉर्ड नहीं हुआ है।"
                        : "No payments recorded yet."}
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {order.payments.map((py) => {
                        const pm = PAYMENT_STATUS_LABELS[py.status];
                        return (
                          <div
                            key={py.id}
                            className="rounded-xl border border-[#E7E2D7] bg-[#FAF8F4]/70 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#111827]">
                                {formatINR(py.amount)} ({py.kind})
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pm.color}`}
                              >
                                {lang === "hi" ? pm.hi : pm.en}
                              </span>
                            </div>
                            {py.transactionRef && (
                              <p className="mt-1 text-[11px] text-[#525866]">
                                UTR: {py.transactionRef}
                              </p>
                            )}
                            {py.note && (
                              <p className="mt-0.5 text-[11px] text-[#525866]">{py.note}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Files */}
                {order.files.length > 0 && (
                  <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
                    <h3 className="font-serif text-lg font-semibold text-[#111827]">
                      {t.track.uploadedFiles}
                    </h3>
                    <ul className="mt-3 space-y-2 text-xs">
                      {order.files.map((f) => (
                        <li key={f.id}>
                          <a
                            href={`/api/files/${f.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between rounded-xl border border-[#E7E2D7] bg-[#FAF8F4]/60 px-3 py-2 hover:border-[#1E3A8A]/40"
                          >
                            <span className="flex items-center gap-2 truncate font-medium text-[#111827]">
                              <FileText className="h-3.5 w-3.5 text-[#1E3A8A]" />
                              {f.originalName}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#525866]" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Balance payment upload */}
            {order.balanceDue > 0 && order.status !== "cancelled" && (
              <form
                onSubmit={handleUploadProof}
                className="rounded-3xl border border-[#E7E2D7] bg-white p-6"
              >
                <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-[#111827]">
                  <Upload className="h-4 w-4 text-[#1E3A8A]" />
                  {lang === "hi"
                    ? "भुगतान करें / स्क्रीनशॉट अपलोड करें"
                    : "Pay Balance / Upload Payment Screenshot"}
                </h3>
                {data.upiQrDataUrl && (
                  <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-4 sm:flex-row">
                    <img
                      src={data.upiQrDataUrl}
                      alt="UPI QR"
                      className="h-28 w-28 rounded-lg border bg-white p-1"
                    />
                    <div className="space-y-1.5 text-center sm:text-left">
                      <p className="text-xs text-[#525866]">
                        UPI ID: <strong className="text-[#111827]">{data.upiId}</strong>
                      </p>
                      <p className="text-sm font-bold text-[#1E3A8A]">
                        {formatINR(order.balanceDue)}
                      </p>
                      {data.upiLink && (
                        <a
                          href={data.upiLink}
                          className="inline-flex rounded-full bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white"
                        >
                          {t.order.payNowUpi}
                        </a>
                      )}
                    </div>
                  </div>
                )}
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <input
                    type="number"
                    required
                    min={1}
                    value={proofAmount}
                    onChange={(e) => setProofAmount(e.target.value)}
                    placeholder="Amount (₹)"
                    className="rounded-xl border border-[#D8D2C5] px-3 py-2 text-xs outline-none focus:border-[#1E3A8A]"
                  />
                  <input
                    type="text"
                    value={proofRef}
                    onChange={(e) => setProofRef(e.target.value)}
                    placeholder="UPI UTR / Ref No."
                    className="rounded-xl border border-[#D8D2C5] px-3 py-2 text-xs outline-none focus:border-[#1E3A8A]"
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                    className="text-xs file:mr-2 file:rounded-full file:border-0 file:bg-[#111827] file:px-3 file:py-1.5 file:text-xs file:text-white"
                  />
                </div>
                <p className="mt-2 text-[11px] text-amber-800">{t.order.proofWarning}</p>
                <button
                  type="submit"
                  disabled={uploadingProof}
                  className="mt-3 rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  {uploadingProof ? "Uploading..." : "Submit Payment Proof"}
                </button>
              </form>
            )}

            {/* Verified Review Form (only completed or delivered) */}
            {(order.status === "completed" || order.status === "delivered") &&
              !order.review && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="rounded-3xl border border-[#E7E2D7] bg-white p-6"
                >
                  <h3 className="font-serif text-lg font-semibold text-[#111827]">
                    {t.track.reviewHeading}
                  </h3>
                  <div className="mt-3 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1"
                      >
                        <Star
                          className={`h-6 w-6 ${
                            star <= rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your honest experience with handwriting neatness, turnaround & campus delivery..."
                    className="mt-3 w-full rounded-xl border border-[#D8D2C5] px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A]"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="mt-3 rounded-full bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white"
                  >
                    {submittingReview ? "Submitting..." : t.track.reviewSubmit}
                  </button>
                </form>
              )}

            {/* Cancellation Request */}
            {order.status !== "delivered" &&
              order.status !== "cancelled" &&
              order.refundStatus === "none" && (
                <form
                  onSubmit={handleCancelSubmit}
                  className="rounded-3xl border border-amber-200 bg-amber-50/60 p-6"
                >
                  <h3 className="font-serif text-lg font-semibold text-amber-950">
                    {t.track.cancelHeading}
                  </h3>
                  <p className="mt-1 text-xs text-amber-900">
                    {lang === "hi"
                      ? settings.cancellationPolicyHi
                      : settings.cancellationPolicyEn}
                  </p>
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Explain why you would like to request cancellation..."
                    className="mt-3 w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingCancel}
                    className="mt-3 rounded-full border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    {submittingCancel ? "Sending..." : t.track.cancelBtn}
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
