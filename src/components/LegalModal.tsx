"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface LegalModalProps {
  title: string;
  paragraphs: string[];
  closeLabel: string;
  onClose: () => void;
}

export function LegalModal({
  title,
  paragraphs,
  closeLabel,
  onClose,
}: LegalModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/80 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-[8px] border border-[#262626] bg-[#121212] p-5 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#262626] pb-4">
          <h2
            id="legal-modal-title"
            className="text-[16px] font-medium tracking-[-0.01em] text-[#F5F5F5]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-[#A3A3A3] transition-colors duration-150 hover:bg-[#262626]/60 hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto overscroll-contain text-[14px] leading-relaxed text-[#A3A3A3]">
          {paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>

        <div className="mt-6 flex justify-end border-t border-[#262626] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-[6px] border border-[#262626] bg-[#0A0A0A] px-5 text-[13px] font-medium text-[#F5F5F5] transition-colors duration-150 hover:bg-[#262626]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5F5F5]/40 sm:h-9 sm:px-4"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}