"use client";

import React from "react";
import { MessageCircle } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { buildWhatsAppLink, getCustomerEnquiryMessage } from "@/lib/whatsapp";

export function FloatingWhatsAppButton({
  whatsappNumber = "919999999999",
}: {
  whatsappNumber?: string;
}) {
  const { lang } = useLanguage();
  const url = buildWhatsAppLink(whatsappNumber, getCustomerEnquiryMessage({ lang }));

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Inkora on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/20 transition-all hover:scale-105 hover:bg-emerald-500"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
