import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Garage 3D — Configurateur & Chiffrage",
  description: "Configure ta voiture en 3D et estime ton budget pièces en direct.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="dark">
      <body className="bg-[#09090B] font-sans text-[#FAFAFA] antialiased">
        {children}
      </body>
    </html>
  );
}