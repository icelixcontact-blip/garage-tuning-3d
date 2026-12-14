import type { Metadata, Viewport } from "next";
import { Anton } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "FleetStudio — Showroom 3D interactif pour agences de location",
  description:
    "Transformez votre flotte en showroom 3D interactif. Vos clients choisissent leur véhicule, le configurent en 3D et réservent directement sur WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`dark ${anton.variable}`}>
      <head>
        <link
          rel="preload"
          href="/models/porsche-911.glb"
          as="fetch"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/draco/draco_wasm_wrapper.js"
          as="fetch"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/draco/draco_decoder.wasm"
          as="fetch"
          crossOrigin="anonymous"
        />
      </head>
      <body className={`${GeistSans.className} overflow-x-clip bg-[#0A0A0A] text-[#F5F5F5] antialiased`}>
        {children}
      </body>
    </html>
  );
}