"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FilePenLine,
  FlaskConical,
  FolderKanban,
  MapPin,
  MessageCircle,
  PackageCheck,
  PenTool,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
} from "lucide-react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { FloatingWhatsAppButton } from "./FloatingWhatsAppButton";
import { useLanguage } from "./LanguageProvider";
import { formatINR } from "@/lib/pricing";
import { buildWhatsAppLink, getCustomerEnquiryMessage } from "@/lib/whatsapp";
import type { PublicCatalogData } from "@/lib/types";

function getServiceIcon(slug: string) {
  if (slug.includes("practical")) return FlaskConical;
  if (slug.includes("project")) return FolderKanban;
  return FilePenLine;
}

const WHY_ICONS = [PenTool, PackageCheck, MapPin, Wallet, ShieldCheck, MessageCircle];

export function HomeClient({ data }: { data: PublicCatalogData }) {
  const { lang, t } = useLanguage();
  const { settings, services, packages, locations, reviews } = data;

  const waUrl = buildWhatsAppLink(
    settings.whatsappNumber,
    getCustomerEnquiryMessage({ lang })
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F4]">
      {/* 1. Navigation Bar */}
      <Navbar />

      <main className="flex-1">
        {/* 2. Hero Section */}
        <section className="paper-grid relative overflow-hidden border-b border-[#E7E2D7]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-12 md:py-24">
            <div className="fade-up md:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#1E3A8A]/20 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#1E3A8A] shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.hero.badge}</span>
              </div>

              <h1 className="mt-6 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#111827] sm:text-5xl lg:text-[58px]">
                {t.hero.titleLine1}
                <br />
                <span className="italic text-[#1E3A8A]">{t.hero.titleLine2}</span>
                <br />
                {t.hero.titleLine3}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#525866] sm:text-lg">
                {t.hero.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/order"
                  className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-slate-900/10 transition-all hover:bg-[#1E3A8A]"
                >
                  {t.hero.orderCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t.hero.whatsappCta}
                </a>
                <Link
                  href="/track"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] bg-white px-5 py-3.5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#1E3A8A]/40"
                >
                  {t.hero.trackCta}
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#525866]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {t.hero.trust1}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {t.hero.trust2}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {t.hero.trust3}
                </span>
              </div>
            </div>

            {/* Editorial Notebook Preview Card */}
            <div className="fade-up md:col-span-5">
              <div className="relative rounded-3xl border border-[#E7E2D7] bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-7">
                <div className="flex items-center justify-between border-b border-[#E7E2D7] pb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E3A8A]">
                      {settings.campusName}
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[#111827]">
                      {settings.businessName} Rate Card
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 border border-amber-200">
                    {lang === "hi" ? "सामग्री शामिल" : "All-inclusive"}
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {services.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4]/70 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#111827]">
                          {lang === "hi" ? s.nameHi : s.nameEn}
                        </p>
                        <p className="text-xs text-[#525866]">
                          {lang === "hi" ? s.turnaroundHi : s.turnaroundEn}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-[#1E3A8A]">
                          {formatINR(s.priceOwnContentPerPage)}
                          <span className="text-[11px] font-normal text-[#525866]">
                            {t.sections.perPage}
                          </span>
                        </p>
                        <p className="text-[11px] text-[#525866]">
                          {lang === "hi" ? "न्यूनतम" : "Min"}{" "}
                          {formatINR(Math.max(settings.minimumOrderAmount, s.minOrderPrice ?? 0))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs leading-relaxed text-blue-900">
                  <div className="flex items-start gap-2">
                    <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
                    <span>{t.hero.integrityNote}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Our Services */}
        <section id="services" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
              {t.sections.servicesTag}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
              {t.sections.servicesTitle}
            </h2>
            <p className="mt-3 text-base text-[#525866]">{t.sections.servicesSubtitle}</p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {services.map((service) => {
              const Icon = getServiceIcon(service.slug);
              const serviceWa = buildWhatsAppLink(
                settings.whatsappNumber,
                getCustomerEnquiryMessage({
                  serviceName: lang === "hi" ? service.nameHi : service.nameEn,
                  lang,
                })
              );

              return (
                <article
                  key={service.id}
                  className="group flex flex-col justify-between rounded-3xl border border-[#E7E2D7] bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-[#1E3A8A]/30 hover:shadow-lg hover:shadow-slate-900/5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111827] text-white transition-colors group-hover:bg-[#1E3A8A]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full border border-[#E7E2D7] bg-[#FAF8F4] px-3 py-1 text-xs font-medium text-[#525866]">
                        {lang === "hi" ? service.turnaroundHi : service.turnaroundEn}
                      </span>
                    </div>

                    <h3 className="mt-5 font-serif text-2xl font-semibold text-[#111827]">
                      {lang === "hi" ? service.nameHi : service.nameEn}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#525866]">
                      {lang === "hi" ? service.descriptionHi : service.descriptionEn}
                    </p>

                    <div className="mt-5 space-y-2.5 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4]/70 p-3.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-[#111827]">
                          {t.sections.ownContentLabel}
                        </span>
                        <span className="shrink-0 font-bold text-[#1E3A8A]">
                          {formatINR(service.priceOwnContentPerPage)}
                          {t.sections.perPage}
                        </span>
                      </div>
                      <div className="h-px bg-[#E7E2D7]" />
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-[#111827]">
                          {t.sections.researchLabel}
                        </span>
                        <span className="shrink-0 font-bold text-[#1E3A8A]">
                          {formatINR(service.priceResearchPerPage)}
                          {t.sections.perPage}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-2">
                    <Link
                      href={`/order?service=${encodeURIComponent(service.id)}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A8A]"
                    >
                      {t.nav.orderNow}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <a
                      href={serviceWa}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Enquire on WhatsApp"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. How It Works */}
        <section
          id="how-it-works"
          className="border-y border-[#E7E2D7] bg-white"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
                {t.sections.howTag}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
                {t.sections.howTitle}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-base text-[#525866]">
                {t.sections.howSubtitle}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {t.steps.map((step, i) => (
                <div
                  key={step.title}
                  className="relative rounded-3xl border border-[#E7E2D7] bg-[#FAF8F4] p-7"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1E3A8A] font-serif text-lg font-semibold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-5 font-serif text-xl font-semibold text-[#111827]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Pricing Section (Live from Database) */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
                {t.sections.pricingTag}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
                {t.sections.pricingTitle}
              </h2>
              <p className="mt-3 text-base text-[#525866]">
                {t.sections.pricingSubtitle}
              </p>
            </div>

            <div className="inline-flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3">
              <span className="text-xs font-medium text-amber-900">
                {t.sections.minOrderLabel}
              </span>
              <span className="font-serif text-2xl font-bold text-amber-900">
                {formatINR(settings.minimumOrderAmount)}
              </span>
            </div>
          </div>

          {/* Pricing table */}
          <div className="mt-10 overflow-hidden rounded-3xl border border-[#E7E2D7] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-[#E7E2D7] bg-[#FAF8F4] text-xs font-semibold uppercase tracking-wider text-[#525866]">
                  <tr>
                    <th className="px-6 py-4">{lang === "hi" ? "सेवा" : "Service"}</th>
                    <th className="px-6 py-4">
                      {lang === "hi" ? "अपनी सामग्री (प्रति पेज)" : "Own Content / Page"}
                    </th>
                    <th className="px-6 py-4">
                      {lang === "hi" ? "रिसर्च व सहयोग (प्रति पेज)" : "Research & Support / Page"}
                    </th>
                    <th className="px-6 py-4">{lang === "hi" ? "न्यूनतम ऑर्डर" : "Min Order"}</th>
                    <th className="px-6 py-4">{lang === "hi" ? "प्रकार" : "Pricing Mode"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E2D7]">
                  {services.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF8F4]/50">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#111827]">
                          {lang === "hi" ? s.nameHi : s.nameEn}
                        </p>
                        <p className="text-xs text-[#525866]">
                          {lang === "hi"
                            ? `न्यूनतम ${s.minimumPages} पेज`
                            : `Min ${s.minimumPages} pages`}{" "}
                          • {lang === "hi" ? s.turnaroundHi : s.turnaroundEn}
                        </p>
                      </td>
                      <td className="px-6 py-4 font-semibold text-[#111827]">
                        {formatINR(s.priceOwnContentPerPage)}
                      </td>
                      <td className="px-6 py-4 font-semibold text-[#1E3A8A]">
                        {formatINR(s.priceResearchPerPage)}
                      </td>
                      <td className="px-6 py-4 text-[#525866]">
                        {formatINR(Math.max(settings.minimumOrderAmount, s.minOrderPrice ?? 0))}
                      </td>
                      <td className="px-6 py-4">
                        {s.pricingType === "custom_quote" ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            {t.sections.customQuoteBadge}
                          </span>
                        ) : s.pricingType === "fixed" ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                            {s.fixedPrice ? formatINR(s.fixedPrice) : "Fixed"}
                          </span>
                        ) : (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                            {lang === "hi" ? "हाइब्रिड / प्रति पेज" : "Hybrid / Per Page"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[#E7E2D7] bg-[#FAF8F4]/70 px-6 py-3.5 text-xs text-[#525866]">
              {lang === "hi"
                ? settings.materialsIncludedNoteHi
                : settings.materialsIncludedNoteEn}{" "}
              •{" "}
              <strong className="text-[#111827]">
                {lang === "hi"
                  ? "UPI: 100% अग्रिम | नकद: 25% अग्रिम, 75% डिलीवरी पर"
                  : `UPI: 100% advance | Cash: ${settings.cashAdvancePercent}% advance, ${100 - settings.cashAdvancePercent}% at delivery`}
              </strong>
            </div>
          </div>

          {/* Fixed Packages */}
          {packages.length > 0 && (
            <div className="mt-10">
              <h3 className="font-serif text-2xl font-semibold text-[#111827]">
                {t.sections.packagesTitle}
              </h3>
              <div className="mt-5 grid gap-5 md:grid-cols-3">
                {packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex flex-col justify-between rounded-3xl border border-[#E7E2D7] bg-white p-6"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-[#111827]">
                          {lang === "hi" ? pkg.nameHi : pkg.nameEn}
                        </h4>
                        <span className="shrink-0 font-serif text-xl font-bold text-[#1E3A8A]">
                          {formatINR(pkg.fixedPrice)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#525866]">
                        {lang === "hi" ? pkg.descriptionHi : pkg.descriptionEn}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium">
                        <span className="rounded-full bg-[#FAF8F4] border border-[#E7E2D7] px-2.5 py-1 text-[#111827]">
                          {pkg.includedPages} {lang === "hi" ? "पेज" : "pages"}
                        </span>
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-blue-800">
                          {pkg.contentOption === "research_support"
                            ? lang === "hi"
                              ? "रिसर्च सहयोग"
                              : "Topic Support"
                            : lang === "hi"
                            ? "अपनी सामग्री"
                            : "Own Content"}
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/order?service=${encodeURIComponent(pkg.serviceId)}&package=${encodeURIComponent(pkg.id)}`}
                      className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#111827] px-4 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#111827] hover:text-white"
                    >
                      {lang === "hi" ? "यह पैकेज चुनें" : "Choose Package"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 6. Why Choose Inkora? */}
        <section className="border-y border-[#E7E2D7] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
                {t.sections.whyTag}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
                {t.sections.whyTitle}
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {t.whyItems.map((item, idx) => {
                const Icon = WHY_ICONS[idx] ?? ShieldCheck;
                return (
                  <div
                    key={item.title}
                    className="rounded-3xl border border-[#E7E2D7] bg-[#FAF8F4]/70 p-6"
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E7E2D7] text-[#1E3A8A]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-[#111827]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#525866]">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Customer Reviews (Approved Only) */}
        <section id="reviews" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
              {t.sections.reviewsTag}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
              {t.sections.reviewsTitle}
            </h2>
            <p className="mt-3 text-base text-[#525866]">
              {t.sections.reviewsSubtitle}
            </p>
          </div>

          {reviews.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-dashed border-[#D5CEBF] bg-white p-10 text-center">
              <Star className="mx-auto h-8 w-8 text-amber-400" />
              <p className="mt-3 text-sm text-[#525866]">{t.sections.noReviewsYet}</p>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-3xl border border-[#E7E2D7] bg-white p-6"
                >
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < rev.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-[#111827]">
                    “{rev.comment}”
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-[#E7E2D7] pt-3 text-xs">
                    <span className="font-semibold text-[#111827]">{rev.customerName}</span>
                    <span className="text-emerald-700 font-medium">
                      {lang === "hi" ? "सत्यापित ऑर्डर" : "Verified Order"}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 8. Contact & Campus Pickup Locations */}
        <section
          id="contact"
          className="border-t border-[#E7E2D7] bg-white"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1E3A8A]">
                {t.sections.contactTag}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl">
                {t.sections.contactTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#525866]">
                {t.sections.contactSubtitle}
              </p>

              <div className="mt-6 space-y-3 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-5 text-sm">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 text-[#1E3A8A]" />
                  <div>
                    <p className="font-semibold text-[#111827]">{t.sections.hoursLabel}</p>
                    <p className="text-xs text-[#525866]">
                      {lang === "hi"
                        ? settings.operatingHoursHi
                        : settings.operatingHoursEn}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 text-[#1E3A8A]" />
                  <div>
                    <p className="font-semibold text-[#111827]">{settings.campusName}</p>
                    <p className="text-xs text-[#525866]">{t.footer.noHomeDelivery}</p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t.sections.whatsappBtn}
                </a>
                <p className="mt-2 text-[11px] leading-relaxed text-[#525866]">
                  {t.sections.whatsappHint}
                </p>
              </div>
            </div>

            <div className="md:col-span-7 space-y-6">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#111827]">
                  {t.sections.pickupLabel}
                </h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {locations.map((loc) => (
                    <div
                      key={loc.id}
                      className="rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4] p-4"
                    >
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
                        <div>
                          <p className="text-sm font-semibold text-[#111827]">
                            {lang === "hi" ? loc.nameHi : loc.nameEn}
                          </p>
                          <p className="mt-0.5 text-xs text-[#525866]">
                            {lang === "hi" ? loc.descriptionHi : loc.descriptionEn}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
                <h3 className="text-sm font-semibold text-amber-950">
                  {t.sections.policyTitle}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-amber-900">
                  {lang === "hi"
                    ? settings.cancellationPolicyHi
                    : settings.cancellationPolicyEn}
                </p>
                <Link
                  href="/policy"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  {lang === "hi" ? "पूरी नीति पढ़ें" : "Read full policy"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 9. Footer */}
      <Footer
        whatsappNumber={settings.whatsappNumber}
        campusName={settings.campusName}
        contactEmail={settings.contactEmail}
      />
      <FloatingWhatsAppButton whatsappNumber={settings.whatsappNumber} />
    </div>
  );
}
