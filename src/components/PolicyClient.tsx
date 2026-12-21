"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, MapPin, ShieldCheck, Wallet } from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { useLanguage } from "./LanguageProvider";
import type { BusinessSettings } from "@/lib/types";

export function PolicyClient({ settings }: { settings: BusinessSettings }) {
  const { lang } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
      <Navbar minimal />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {lang === "hi" ? "होम पर वापस जाएँ" : "Back to Home"}
        </Link>

        <h1 className="mt-4 font-serif text-3xl font-semibold text-[#111827] sm:text-4xl">
          {lang === "hi"
            ? "रद्दीकरण, रिफ़ंड और सेवा नीतियाँ"
            : "Cancellation, Refund & Service Policies"}
        </h1>
        <p className="mt-2 text-sm text-[#525866]">
          {lang === "hi"
            ? "कृपया ऑर्डर देने से पहले इन स्पष्ट नियमों को पढ़ें।"
            : "Please review these clear terms before confirming your order."}
        </p>

        <div className="mt-8 space-y-6">
          <section className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
              <ShieldCheck className="h-5 w-5 text-[#1E3A8A]" />
              {lang === "hi" ? "1. रद्दीकरण और रिफ़ंड नीति" : "1. Cancellation & Refund Policy"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              {lang === "hi" ? settings.cancellationPolicyHi : settings.cancellationPolicyEn}
            </p>
          </section>

          <section className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
              <Wallet className="h-5 w-5 text-[#1E3A8A]" />
              {lang === "hi" ? "2. भुगतान और सत्यापन नियम" : "2. Payment & Verification Rules"}
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#525866]">
              <li>
                {lang === "hi"
                  ? "UPI (QR कोड या लिंक) ग्राहक 100% अग्रिम भुगतान करते हैं।"
                  : "UPI (QR code or payment link) orders require 100% advance payment."}
              </li>
              <li>
                {lang === "hi"
                  ? `नकद (Cash) ग्राहक काम शुरू होने से पहले ${settings.cashAdvancePercent}% अग्रिम और शेष ${100 - settings.cashAdvancePercent}% डिलीवरी के समय देते हैं।`
                  : `Cash orders require ${settings.cashAdvancePercent}% advance before work begins and ${100 - settings.cashAdvancePercent}% balance at campus handover.`}
              </li>
              <li>
                {lang === "hi"
                  ? "अपलोड किए गए भुगतान स्क्रीनशॉट कभी भी अपने-आप सत्यापित नहीं होते; एडमिन मैन्युअल रूप से जांच करता है।"
                  : "Uploaded payment screenshots are NEVER automatically verified. The Inkora admin manually verifies every payment."}
              </li>
            </ul>
          </section>

          <section className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
              <MapPin className="h-5 w-5 text-[#1E3A8A]" />
              {lang === "hi" ? "3. कैंपस-ओनली डिलीवरी नियम" : "3. Campus-Only Delivery Area"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              {lang === "hi"
                ? `${settings.campusName} के अंदर और तय किए गए नज़दीकी पिकअप पॉइंट्स पर ही डिलीवरी उपलब्ध है। होम डिलीवरी उपलब्ध नहीं है।`
                : `Delivery is strictly available inside ${settings.campusName} and agreed nearby pickup locations. We do not provide home delivery.`}
            </p>
          </section>

          <section className="rounded-3xl border border-[#E7E2D7] bg-white p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-[#111827]">
              <BookOpen className="h-5 w-5 text-[#1E3A8A]" />
              {lang === "hi" ? "4. अकादमिक सहयोग अस्वीकरण" : "4. Academic Support Notice"}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              {lang === "hi"
                ? "Inkora सीखने, नोट्स फ़ॉर्मेटिंग और स्पष्ट प्रस्तुति के लिए अकादमिक सहायता प्रदान करता है। छात्र अपने कार्य की अंतिम समीक्षा करने और अपने संस्थान के नियमों का पालन करने के लिए स्वयं जिम्मेदार हैं।"
                : "Inkora supports learning, formatting, and clean academic presentation. Customers are responsible for reviewing their work and complying with their college or university's academic integrity policies."}
            </p>
          </section>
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
