"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X, Globe } from "lucide-react";
import { InkoraLogo } from "./InkoraLogo";
import { useLanguage } from "./LanguageProvider";

export function Navbar({ minimal = false }: { minimal?: boolean }) {
  const { lang, toggleLang, t } = useLanguage();
  const [open, setOpen] = useState(false);

  const navLinks = minimal
    ? [
        { href: "/", label: lang === "hi" ? "होम" : "Home" },
        { href: "/track", label: t.nav.track },
        { href: "/account", label: t.nav.account },
      ]
    : [
        { href: "/#services", label: t.nav.services },
        { href: "/#how-it-works", label: t.nav.howItWorks },
        { href: "/#pricing", label: t.nav.pricing },
        { href: "/#reviews", label: t.nav.reviews },
        { href: "/#contact", label: t.nav.contact },
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E2D7]/90 bg-[#FAF8F4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-lg">
          <InkoraLogo />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#525866] transition-colors hover:text-[#111827]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Switch language"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E2D7] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#1E3A8A]/40 hover:bg-slate-50"
          >
            <Globe className="h-3.5 w-3.5 text-[#1E3A8A]" />
            <span>{lang === "en" ? "हिंदी" : "EN"}</span>
          </button>

          {!minimal && (
            <>
              <Link
                href="/track"
                className="rounded-full px-3 py-1.5 text-sm font-medium text-[#525866] transition-colors hover:text-[#111827]"
              >
                {t.nav.track}
              </Link>
              <Link
                href="/account"
                className="rounded-full px-3 py-1.5 text-sm font-medium text-[#525866] transition-colors hover:text-[#111827]"
              >
                {t.nav.account}
              </Link>
            </>
          )}

          <Link
            href="/order"
            className="inline-flex items-center justify-center rounded-full bg-[#111827] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E3A8A]"
          >
            {t.nav.orderNow}
          </Link>
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 rounded-full border border-[#E7E2D7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827]"
          >
            <Globe className="h-3.5 w-3.5 text-[#1E3A8A]" />
            <span>{lang === "en" ? "हिंदी" : "EN"}</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7E2D7] bg-white text-[#111827]"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="border-t border-[#E7E2D7] bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#FAF8F4]"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-[#E7E2D7]" />
            <Link
              href="/track"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#FAF8F4]"
            >
              {t.nav.track}
            </Link>
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#FAF8F4]"
            >
              {t.nav.account}
            </Link>
            <Link
              href="/order"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-full bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white"
            >
              {t.nav.orderNow}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
