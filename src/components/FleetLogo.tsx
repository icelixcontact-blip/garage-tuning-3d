import React from "react";

export function FleetLogo({ className = "" }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 sm:gap-3 select-none ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <polygon
          points="32,6 56,19.5 56,44.5 32,58 8,44.5 8,19.5"
          stroke="#E4E4E7"
          strokeWidth="2"
          fill="#0E0F11"
        />
        <polyline
          points="8,19.5 32,33 56,19.5"
          stroke="#52525B"
          strokeWidth="1.4"
        />
        <line x1="32" y1="33" x2="32" y2="58" stroke="#52525B" strokeWidth="1.4" />
        <path
          d="M19.5 23.5H29.8V26.8H23.2V30.5H28.8V33.6H23.2V41H19.5V23.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M33.2 36.6H36.8C37 37.9 38 38.5 39.7 38.5C41.2 38.5 42.1 37.9 42.1 36.9C42.1 35.8 41.1 35.4 38.8 34.9C35.3 34.1 33.6 32.9 33.6 29.9C33.6 26.9 36 25 39.6 25C43.2 25 45.4 26.8 45.6 29.7H42.1C41.9 28.4 41 27.8 39.5 27.8C38.1 27.8 37.1 28.4 37.1 29.4C37.1 30.4 38.1 30.8 40.4 31.3C43.9 32.1 45.8 33.3 45.8 36.4C45.8 39.6 43.4 41.3 39.6 41.3C35.6 41.3 33.4 39.5 33.2 36.6Z"
          fill="#D4D4D8"
        />
      </svg>
      <span className="text-[13px] sm:text-[15px] tracking-[0.16em] sm:tracking-[0.18em] text-[#FFFFFF] uppercase leading-none">
        <span className="font-normal">FLEET</span>
        <span className="font-light text-[#A1A1A6]">STUDIO</span>
      </span>
    </div>
  );
}