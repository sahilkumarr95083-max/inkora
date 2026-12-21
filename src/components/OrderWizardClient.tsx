"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  Info,
  MapPin,
  MessageCircle,
  QrCode,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { useLanguage } from "./LanguageProvider";
import { calculateOrderEstimate, formatINR } from "@/lib/pricing";
import type {
  BusinessSettings,
  ContentOption,
  OrderDetail,
  PaymentMethod,
  PickupLocation,
  PricingPackage,
  ServiceItem,
  UserProfile,
} from "@/lib/types";

interface OrderResult {
  order: OrderDetail;
  upiLink: string;
  upiQrDataUrl: string;
  upiId: string;
  whatsappUrl: string;
}

export function OrderWizardClient({
  settings,
  services,
  packages,
  locations,
  initialUser,
  initialServiceId,
  initialPackageId,
}: {
  settings: BusinessSettings;
  services: ServiceItem[];
  packages: PricingPackage[];
  locations: PickupLocation[];
  initialUser: UserProfile | null;
  initialServiceId?: string;
  initialPackageId?: string;
}) {
  const { lang, t } = useLanguage();

  const defaultService =
    services.find((s) => s.id === initialServiceId) ?? services[0];
  const defaultPkg =
    packages.find((p) => p.id === initialPackageId && p.serviceId === defaultService?.id) ??
    null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [serviceId, setServiceId] = useState(defaultService?.id ?? "");
  const [contentOption, setContentOption] = useState<ContentOption>(
    defaultPkg?.contentOption ?? "own_content"
  );
  const [packageId, setPackageId] = useState<string>(defaultPkg?.id ?? "");

  // Step 2
  const [customerName, setCustomerName] = useState(initialUser?.fullName ?? "");
  const [mobile, setMobile] = useState(initialUser?.mobile ?? "");
  const [email, setEmail] = useState(initialUser?.email ?? "");
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [pageCountRaw, setPageCountRaw] = useState(
    defaultPkg ? String(defaultPkg.includedPages) : ""
  );
  const tomorrowIso = useMemo(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }, []);
  const [deadline, setDeadline] = useState(tomorrowIso);
  const [pickupLocationId, setPickupLocationId] = useState(locations[0]?.id ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [instructions, setInstructions] = useState("");

  // Step 3
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi_qr");
  const [transactionRef, setTransactionRef] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [policyAck, setPolicyAck] = useState(false);
  const [qrPreview, setQrPreview] = useState<{
    qrDataUrl: string;
    upiLink: string;
    upiId: string;
  } | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OrderResult | null>(null);

  const selectedService = services.find((s) => s.id === serviceId) ?? services[0];
  const servicePackages = packages.filter((p) => p.serviceId === selectedService?.id);
  const selectedPackage = servicePackages.find((p) => p.id === packageId) ?? null;

  const parsedPageCount =
    pageCountRaw.trim() !== "" && Number.isFinite(Number(pageCountRaw))
      ? Math.max(1, Math.floor(Number(pageCountRaw)))
      : null;

  const estimate = useMemo(() => {
    if (!selectedService) return null;
    return calculateOrderEstimate({
      service: selectedService,
      selectedPackage,
      contentOption,
      pageCount: parsedPageCount,
      paymentMethod,
      settings,
    });
  }, [selectedService, selectedPackage, contentOption, parsedPageCount, paymentMethod, settings]);

  // Fetch live UPI QR code when on step 3
  useEffect(() => {
    if (step !== 3 || !estimate) return;
    if (paymentMethod === "cash") return;
    let cancelled = false;
    fetch(
      `/api/upi-qr?amount=${encodeURIComponent(String(estimate.requiredAdvance))}&note=${encodeURIComponent(
        `Inkora ${selectedService?.nameEn ?? "Order"}`
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.qrDataUrl) {
          setQrPreview(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [step, estimate?.requiredAdvance, paymentMethod, selectedService?.nameEn]);

  const handleSelectPackage = (pkgId: string) => {
    setPackageId(pkgId);
    const pkg = servicePackages.find((p) => p.id === pkgId);
    if (pkg) {
      setContentOption(pkg.contentOption);
      setPageCountRaw(String(pkg.includedPages));
    }
  };

  const handleStep2Next = () => {
    setError("");
    if (customerName.trim().length < 2) {
      setError(lang === "hi" ? "कृपया अपना पूरा नाम लिखें।" : "Please enter your full name.");
      return;
    }
    if (!/^(?:\+?91[\s-]?)?[6-9]\d{9}$/.test(mobile.trim())) {
      setError(
        lang === "hi"
          ? "कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।"
          : "Please enter a valid 10-digit Indian mobile number."
      );
      return;
    }
    if (subject.trim().length < 2) {
      setError(lang === "hi" ? "कृपया विषय (Subject) भरें।" : "Please enter the subject.");
      return;
    }
    if (title.trim().length < 3) {
      setError(
        lang === "hi"
          ? "कृपया असाइनमेंट का शीर्षक/विषय लिखें।"
          : "Please enter the assignment title or topic."
      );
      return;
    }
    if (!deadline) {
      setError(lang === "hi" ? "कृपया अंतिम तिथि चुनें।" : "Please choose a deadline date.");
      return;
    }
    if (!pickupLocationId) {
      setError(
        lang === "hi"
          ? "कृपया कैंपस पिकअप स्थान चुनें।"
          : "Please select a campus pickup location."
      );
      return;
    }
    setStep(3);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!policyAck) {
      setError(
        lang === "hi"
          ? "कृपया आगे बढ़ने से पहले रद्दीकरण और रिफ़ंड नीति को स्वीकार करें।"
          : "Please read and accept the Cancellation & Refund Policy before confirming."
      );
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("serviceId", serviceId);
      if (packageId) form.append("packageId", packageId);
      form.append("contentOption", contentOption);
      form.append("pickupLocationId", pickupLocationId);
      form.append("customerName", customerName.trim());
      form.append("mobile", mobile.trim());
      if (email.trim()) form.append("email", email.trim());
      form.append("subject", subject.trim());
      form.append("title", title.trim());
      if (parsedPageCount) form.append("pageCount", String(parsedPageCount));
      form.append("deadline", deadline);
      form.append("additionalInstructions", instructions.trim());
      form.append("paymentMethod", paymentMethod);
      form.append("transactionRef", transactionRef.trim());
      form.append("policyAcknowledged", "true");
      for (const f of files) {
        form.append("files", f);
      }
      if (proofFile) {
        form.append("paymentProof", proofFile);
      }

      const res = await fetch("/api/orders", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place order.");
        setSubmitting(false);
        return;
      }

      setResult(data as OrderResult);
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(settings.upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  if (result) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
        <Navbar minimal />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-14 sm:px-6">
          <div className="rounded-3xl border border-[#E7E2D7] bg-white p-7 text-center shadow-sm sm:p-10">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h1 className="mt-4 font-serif text-3xl font-semibold text-[#111827]">
              {t.order.successTitle}
            </h1>
            <p className="mt-2 text-sm text-[#525866]">{t.order.successSubtitle}</p>

            <div className="mt-6 rounded-2xl border border-[#1E3A8A]/20 bg-blue-50/60 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A8A]">
                {t.order.orderIdLabel}
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-[#111827]">
                {result.order.orderCode}
              </p>
              <p className="mt-2 text-xs text-[#525866]">
                {lang === "hi"
                  ? `अनुमानित कुल: ${formatINR(result.order.estimatedPrice)} | अग्रिम देय: ${formatINR(result.order.requiredAdvance)}`
                  : `Estimated Total: ${formatINR(result.order.estimatedPrice)} | Advance Due: ${formatINR(result.order.requiredAdvance)}`}
              </p>
            </div>

            {result.order.paymentMethod !== "cash" && (
              <div className="mt-6 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-5 text-left">
                <p className="text-xs font-semibold text-[#111827]">
                  {lang === "hi"
                    ? "अगर आपने अभी भुगतान नहीं किया है, तो इस QR कोड से भुगतान करें:"
                    : "Haven't paid yet? Scan this exact-amount UPI QR code:"}
                </p>
                <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
                  <img
                    src={result.upiQrDataUrl}
                    alt="UPI Payment QR Code"
                    className="h-36 w-36 rounded-xl border border-[#E7E2D7] bg-white p-1.5"
                  />
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <p className="text-xs text-[#525866]">
                      UPI ID: <strong className="text-[#111827]">{result.upiId}</strong>
                    </p>
                    <a
                      href={result.upiLink}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172E6D]"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      {t.order.payNowUpi}
                    </a>
                    <p className="text-[11px] text-amber-800">
                      {t.order.proofWarning}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <a
                href={result.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                {t.order.whatsappConfirmBtn}
              </a>
              <Link
                href={`/track?code=${encodeURIComponent(result.order.orderCode)}&mobile=${encodeURIComponent(result.order.mobile)}`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#111827] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
              >
                {t.order.trackNowBtn}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </main>
        <Footer
          whatsappNumber={settings.whatsappNumber}
          campusName={settings.campusName}
          contactEmail={settings.contactEmail}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
      <Navbar minimal />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="font-serif text-3xl font-semibold text-[#111827] sm:text-4xl">
            {t.order.pageTitle}
          </h1>
          <p className="mt-1.5 text-sm text-[#525866]">{t.order.pageSubtitle}</p>

          {/* Progress Steps */}
          <div className="mt-6 grid grid-cols-3 gap-2">
            {[
              { n: 1 as const, label: t.order.step1 },
              { n: 2 as const, label: t.order.step2 },
              { n: 3 as const, label: t.order.step3 },
            ].map((item) => {
              const active = step === item.n;
              const done = step > item.n;
              return (
                <button
                  key={item.n}
                  type="button"
                  onClick={() => (item.n < step ? setStep(item.n) : undefined)}
                  className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition-all sm:px-4 ${
                    active
                      ? "border-[#1E3A8A] bg-[#1E3A8A] text-white"
                      : done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-[#E7E2D7] bg-white text-[#525866]"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmitOrder}>
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-6 rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-sm sm:p-8">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  {t.order.selectService}
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {services.map((s) => {
                    const active = s.id === serviceId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setServiceId(s.id);
                          setPackageId("");
                        }}
                        className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                          active
                            ? "border-[#1E3A8A] bg-blue-50/70 ring-1 ring-[#1E3A8A]"
                            : "border-[#E7E2D7] bg-[#FAF8F4]/50 hover:border-[#1E3A8A]/40"
                        }`}
                      >
                        <p className="font-semibold text-[#111827]">
                          {lang === "hi" ? s.nameHi : s.nameEn}
                        </p>
                        <p className="mt-1 text-xs text-[#525866]">
                          {lang === "hi" ? s.turnaroundHi : s.turnaroundEn}
                        </p>
                        <p className="mt-3 text-xs font-bold text-[#1E3A8A]">
                          {formatINR(
                            contentOption === "research_support"
                              ? s.priceResearchPerPage
                              : s.priceOwnContentPerPage
                          )}
                          {t.sections.perPage}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  {t.order.selectContent}
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setContentOption("own_content");
                      setPackageId("");
                    }}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      contentOption === "own_content"
                        ? "border-[#1E3A8A] bg-blue-50/70 ring-1 ring-[#1E3A8A]"
                        : "border-[#E7E2D7] bg-[#FAF8F4]/50 hover:border-[#1E3A8A]/40"
                    }`}
                  >
                    <p className="font-semibold text-[#111827]">
                      {t.sections.ownContentLabel}
                    </p>
                    <p className="mt-1 text-xs text-[#525866]">
                      {t.sections.ownContentDesc}
                    </p>
                    {selectedService && (
                      <p className="mt-2 text-xs font-bold text-[#1E3A8A]">
                        {formatINR(selectedService.priceOwnContentPerPage)}
                        {t.sections.perPage}
                      </p>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContentOption("research_support");
                      setPackageId("");
                    }}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      contentOption === "research_support"
                        ? "border-[#1E3A8A] bg-blue-50/70 ring-1 ring-[#1E3A8A]"
                        : "border-[#E7E2D7] bg-[#FAF8F4]/50 hover:border-[#1E3A8A]/40"
                    }`}
                  >
                    <p className="font-semibold text-[#111827]">
                      {t.sections.researchLabel}
                    </p>
                    <p className="mt-1 text-xs text-[#525866]">
                      {t.sections.researchDesc}
                    </p>
                    {selectedService && (
                      <p className="mt-2 text-xs font-bold text-[#1E3A8A]">
                        {formatINR(selectedService.priceResearchPerPage)}
                        {t.sections.perPage}
                      </p>
                    )}
                  </button>
                </div>
              </div>

              {servicePackages.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-[#111827]">
                    {t.order.selectPackage}
                  </h2>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPackageId("")}
                      className={`rounded-xl border px-4 py-3 text-left text-xs font-medium ${
                        packageId === ""
                          ? "border-[#111827] bg-[#111827] text-white"
                          : "border-[#E7E2D7] bg-white text-[#111827]"
                      }`}
                    >
                      {t.order.noPackage}
                    </button>
                    {servicePackages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg.id)}
                        className={`rounded-xl border px-4 py-3 text-left text-xs ${
                          packageId === pkg.id
                            ? "border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] ring-1 ring-[#1E3A8A]"
                            : "border-[#E7E2D7] bg-white text-[#111827]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{lang === "hi" ? pkg.nameHi : pkg.nameEn}</span>
                          <span>{formatINR(pkg.fixedPrice)}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          {pkg.includedPages} {lang === "hi" ? "पेज" : "pages"}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  {t.order.next}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5 rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-sm sm:p-8">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.customerName} *
                  </span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.mobile} *
                  </span>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.emailOptional}
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.subject} *
                  </span>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Operating Systems / Organic Chemistry"
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-[#111827]">
                  {t.order.title} *
                </span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Unit 3 CPU Scheduling Algorithms Assignment"
                  className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.pageCount}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={pageCountRaw}
                    onChange={(e) => setPageCountRaw(e.target.value)}
                    placeholder="e.g. 12"
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#111827]">
                    {t.order.deadline} *
                  </span>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().slice(0, 10)}
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                  <MapPin className="h-3.5 w-3.5 text-[#1E3A8A]" />
                  {t.order.pickupLocation} *
                </span>
                <select
                  required
                  value={pickupLocationId}
                  onChange={(e) => setPickupLocationId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {lang === "hi" ? loc.nameHi : loc.nameEn}
                      {loc.descriptionEn ? ` — ${lang === "hi" ? loc.descriptionHi : loc.descriptionEn}` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-amber-800">{t.footer.noHomeDelivery}</p>
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                  <FileUp className="h-3.5 w-3.5 text-[#1E3A8A]" />
                  {t.order.uploadFiles}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const selected = Array.from(e.target.files ?? []).slice(0, 5);
                    setFiles(selected);
                  }}
                  className="mt-1.5 block w-full rounded-xl border border-dashed border-[#C7BFAF] bg-[#FAF8F4]/70 px-3.5 py-3 text-xs file:mr-3 file:rounded-full file:border-0 file:bg-[#111827] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#1E3A8A]"
                />
                {files.length > 0 && (
                  <p className="mt-1 text-[11px] text-emerald-700">
                    {files.map((f) => f.name).join(", ")}
                  </p>
                )}
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#111827]">
                  {t.order.instructions}
                </span>
                <textarea
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={
                    lang === "hi"
                      ? "जैसे: नीला पेन, केवल एक तरफ लिखें, ब्लैक पेन से हेडिंग..."
                      : "e.g. Blue ball pen, write on one side only, draw margin lines, include index page..."
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F4]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E3A8A] focus:bg-white"
                />
              </label>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t.order.back}
                </button>
                <button
                  type="button"
                  onClick={handleStep2Next}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  {t.order.next}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && estimate && (
            <div className="grid gap-6 md:grid-cols-12">
              {/* Estimate summary */}
              <div className="space-y-4 md:col-span-5">
                <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-sm">
                  <h2 className="font-serif text-xl font-semibold text-[#111827]">
                    {t.order.summaryTitle}
                  </h2>

                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#525866]">{lang === "hi" ? "सेवा" : "Service"}</dt>
                      <dd className="font-semibold text-[#111827]">
                        {lang === "hi" ? selectedService?.nameHi : selectedService?.nameEn}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#525866]">{lang === "hi" ? "विकल्प" : "Option"}</dt>
                      <dd className="font-medium text-[#111827]">
                        {contentOption === "research_support"
                          ? lang === "hi"
                            ? "रिसर्च और सहयोग"
                            : "Research & Support"
                          : lang === "hi"
                          ? "अपनी सामग्री"
                          : "Own Content"}
                      </dd>
                    </div>
                    {selectedPackage && (
                      <div className="flex justify-between">
                        <dt className="text-[#525866]">{lang === "hi" ? "पैकेज" : "Package"}</dt>
                        <dd className="font-semibold text-[#1E3A8A]">
                          {lang === "hi" ? selectedPackage.nameHi : selectedPackage.nameEn}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-[#525866]">{lang === "hi" ? "अनुमानित पेज" : "Effective Pages"}</dt>
                      <dd className="font-medium text-[#111827]">
                        {estimate.effectivePages ?? "TBD"}
                      </dd>
                    </div>
                    {estimate.minimumApplied && (
                      <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        {lang === "hi"
                          ? `न्यूनतम ऑर्डर नियम लागू (${formatINR(estimate.minimumOrderAmount)})`
                          : `Minimum order price applied (${formatINR(estimate.minimumOrderAmount)})`}
                      </div>
                    )}
                    <div className="my-2 h-px bg-[#E7E2D7]" />
                    <div className="flex justify-between text-sm">
                      <dt className="font-semibold text-[#111827]">
                        {lang === "hi" ? "अनुमानित कुल मूल्य" : "Estimated Total"}
                      </dt>
                      <dd className="font-serif text-xl font-bold text-[#1E3A8A]">
                        {formatINR(estimate.estimatedTotal)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-xs">
                      <dt className="text-[#525866]">
                        {lang === "hi"
                          ? `अग्रिम देय (${estimate.advancePercent}%)`
                          : `Advance Due Now (${estimate.advancePercent}%)`}
                      </dt>
                      <dd className="font-bold text-emerald-700">
                        {formatINR(estimate.requiredAdvance)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-xs">
                      <dt className="text-[#525866]">
                        {lang === "hi" ? "डिलीवरी पर शेष" : "Balance at Pickup"}
                      </dt>
                      <dd className="font-semibold text-[#111827]">
                        {formatINR(estimate.balanceOnDelivery)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 space-y-2 rounded-2xl border border-blue-100 bg-blue-50/60 p-3 text-[11px] leading-relaxed text-blue-950">
                    <p className="flex items-start gap-1.5">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" />
                      <span>{t.order.reviewNotice}</span>
                    </p>
                    <p className="font-medium text-emerald-800">{t.order.materialsNote}</p>
                  </div>
                </div>
              </div>

              {/* Payment & Policy Confirmation */}
              <div className="space-y-5 rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-sm md:col-span-7 sm:p-7">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    {t.order.paymentMethod}
                  </h2>
                  <div className="mt-3 space-y-2.5">
                    {[
                      {
                        id: "upi_qr" as PaymentMethod,
                        icon: QrCode,
                        title: t.order.upiQrTitle,
                        desc: t.order.upiQrDesc,
                      },
                      {
                        id: "upi_link" as PaymentMethod,
                        icon: Smartphone,
                        title: t.order.upiLinkTitle,
                        desc: t.order.upiLinkDesc,
                      },
                      {
                        id: "cash" as PaymentMethod,
                        icon: Wallet,
                        title: t.order.cashTitle,
                        desc:
                          lang === "hi"
                            ? `काम शुरू होने से पहले ${settings.cashAdvancePercent}% अग्रिम और शेष ${100 - settings.cashAdvancePercent}% डिलीवरी के समय।`
                            : `Pay ${settings.cashAdvancePercent}% advance before work starts, remaining ${100 - settings.cashAdvancePercent}% at campus delivery.`,
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-[#1E3A8A] bg-blue-50/70 ring-1 ring-[#1E3A8A]"
                              : "border-[#E7E2D7] bg-[#FAF8F4]/50 hover:border-[#1E3A8A]/40"
                          }`}
                        >
                          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#1E3A8A]" />
                          <div>
                            <p className="text-sm font-semibold text-[#111827]">{opt.title}</p>
                            <p className="text-xs text-[#525866]">{opt.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live UPI QR / Link Box */}
                {paymentMethod !== "cash" && (
                  <div className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-4">
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                      {paymentMethod === "upi_qr" && qrPreview?.qrDataUrl && (
                        <img
                          src={qrPreview.qrDataUrl}
                          alt="UPI QR code"
                          className="h-32 w-32 rounded-xl border border-[#E7E2D7] bg-white p-1"
                        />
                      )}
                      <div className="flex-1 space-y-2 text-center sm:text-left">
                        <p className="text-xs text-[#525866]">
                          {lang === "hi" ? "राशि" : "Amount"}:{" "}
                          <strong className="text-sm text-[#111827]">
                            {formatINR(estimate.requiredAdvance)}
                          </strong>
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                          <code className="rounded-lg border border-[#E7E2D7] bg-white px-2.5 py-1 text-xs font-semibold text-[#111827]">
                            {settings.upiId}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyUpi}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E7E2D7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A]"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedUpi ? t.order.copied : t.order.copyUpi}
                          </button>
                        </div>
                        {qrPreview?.upiLink && (
                          <a
                            href={qrPreview.upiLink}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#1E3A8A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#172E6D]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {t.order.payNowUpi}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional UTR + Payment Screenshot */}
                <div className="space-y-3 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4]/50 p-4">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111827]">
                      {t.order.txRefLabel}
                    </span>
                    <input
                      type="text"
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="e.g. 423198765432"
                      className="mt-1 w-full rounded-xl border border-[#D8D2C5] bg-white px-3 py-2 text-xs outline-none focus:border-[#1E3A8A]"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#111827]">
                      {t.order.proofLabel}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                      className="mt-1 block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-[#111827] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                    />
                  </label>
                  <p className="text-[11px] font-medium text-amber-800">
                    {t.order.proofWarning}
                  </p>
                </div>

                {/* Cancellation & Refund Policy BEFORE Confirmation */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <p className="text-xs font-semibold text-amber-950">
                    {t.sections.policyTitle}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
                    {lang === "hi"
                      ? settings.cancellationPolicyHi
                      : settings.cancellationPolicyEn}
                  </p>
                  <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs font-medium text-[#111827]">
                    <input
                      type="checkbox"
                      checked={policyAck}
                      onChange={(e) => setPolicyAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E3A8A]"
                    />
                    <span>{t.order.policyAck}</span>
                  </label>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] px-5 py-2.5 text-sm font-semibold text-[#111827]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    {t.order.back}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-60"
                  >
                    {submitting ? t.order.submitting : t.order.confirmBtn}
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </main>

      <Footer
        whatsappNumber={settings.whatsappNumber}
        campusName={settings.campusName}
        contactEmail={settings.contactEmail}
      />
    </div>
  );
}
