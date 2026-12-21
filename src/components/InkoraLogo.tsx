import React from "react";

export function InkoraLogo({
  className = "",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
          light
            ? "bg-white/10 border-white/20 text-white"
            : "bg-[#111827] border-[#111827] text-[#FAF8F4]"
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19l7-7 3 3-7 7-3-3z" />
          <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
          <path d="M2 2l7.586 7.586" />
          <circle cx="11" cy="11" r="1.5" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-serif text-[21px] font-semibold tracking-tight ${
            light ? "text-white" : "text-[#111827]"
          }`}
        >
          Inkora
        </span>
        <span
          className={`text-[10px] font-medium uppercase tracking-[0.14em] ${
            light ? "text-slate-300" : "text-[#525866]"
          }`}
        >
          Academic Support
        </span>
      </span>
    </span>
  );
}
