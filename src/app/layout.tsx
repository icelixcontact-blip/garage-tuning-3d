import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "FleetStudio — Bespoke 3D Fleet Configurator",
  description: "Minimalist 3D vehicle studio for sport and luxury car rental agencies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="dark">
      <body className={`${GeistSans.className} bg-[#050507] text-[#FFFFFF] antialiased`}>
        {children}
      </body>
    </html>
  );
}