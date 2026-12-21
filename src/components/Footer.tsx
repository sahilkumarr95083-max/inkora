"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, MessageCircle } from "lucide-react";
import { InkoraLogo } from "./InkoraLogo";
import { useLanguage } from "./LanguageProvider";
import { buildWhatsAppLink, getCustomerEnquiryMessage } from "@/lib/whatsapp";

export function Footer({
  whatsappNumber = "919999999999",
  campusName = "Main College Campus",
  contactEmail = "hello@inkora.local",
}: {
  whatsappNumber?: string;
  campusName?: string;
  contactEmail?: string;
}) {
  const { lang, setLang, t } = useLanguage();
  const waUrl = buildWhatsAppLink(whatsappNumber, getCustomerEnquiryMessage({ lang }));

  return (
    <footer className="border-t border-[#E7E2D7] bg-[#111827] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <InkoraLogo light />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              {t.footer.desc}
            </p>
            <p className="mt-3 text-xs font-medium text-amber-300/90">
              {campusName} • {t.footer.noHomeDelivery}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {t.sections.whatsappBtn}
              </a>
              <div className="inline-flex rounded-full border border-white/15 bg-white/5 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    lang === "en" ? "bg-white text-[#111827]" : "text-slate-300"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang("hi")}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    lang === "hi" ? "bg-white text-[#111827]" : "text-slate-300"
                  }`}
                >
                  हिंदी
                </button>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t.footer.quickLinks}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/order" className="hover:text-white transition-colors">
                  {t.nav.orderNow}
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-white transition-colors">
                  {t.nav.track}
                </Link>
              </li>
              <li>
                <Link href="/account" className="hover:text-white transition-colors">
                  {t.nav.account}
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="hover:text-white transition-colors">
                  {t.nav.pricing}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t.footer.legal}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/policy" className="hover:text-white transition-colors">
                  {t.footer.policyLink}
                </Link>
              </li>
              <li>
                <a href={`mailto:${contactEmail}`} className="hover:text-white transition-colors">
                  {contactEmail}
                </a>
              </li>
              <li>
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t.footer.adminLogin}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Inkora. {t.footer.copyright}</p>
          <p>{t.hero.integrityNote.split(".")[0]}.</p>
        </div>
      </div>
    </footer>
  );
}
