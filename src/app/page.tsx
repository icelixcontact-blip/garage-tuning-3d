import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";

export default function HomePage() {
  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#09090B] px-6 py-8 sm:px-12">
      <header className="flex items-center justify-between border-b border-[#27272A] pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-[#EF4444]">
            <Wrench className="h-4 w-4 text-[#FAFAFA]" />
          </span>
          <span className="text-base font-black italic tracking-tight uppercase text-[#FAFAFA]">
            ATELIER 3D
          </span>
        </div>
        <Link
          href="/login"
          className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] transition-colors hover:text-[#FAFAFA]"
        >
          Connexion
        </Link>
      </header>

      <section className="mx-auto flex w-full max-w-3xl flex-col items-start gap-6 py-16">
        <span className="border-l-2 border-[#EF4444] pl-3 text-xs font-bold uppercase tracking-widest text-[#A1A1AA]">
          Configurateur 3D • Chiffrage en direct
        </span>
        <h1 className="text-4xl font-black italic leading-[1.05] tracking-tight uppercase text-[#FAFAFA] sm:text-6xl">
          Prépare ta caisse en 3D. Vérifie la compatibilité et le budget avant d&apos;acheter.
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
          Choisis le style, la matière et la finition en temps réel sur ton modèle.
          Estime le coût total de ta prépa en un coup d&apos;œil.
        </p>

        <Link
          href="/garage"
          className="mt-2 inline-flex items-center gap-3 rounded-lg bg-[#EF4444] px-7 py-4 text-sm font-bold italic uppercase tracking-wider text-[#FAFAFA] transition-transform active:scale-[0.98] hover:bg-[#DC2626]"
        >
          Configurer ma voiture
          <ArrowRight className="h-5 w-5" />
        </Link>
      </section>

      <footer className="flex flex-wrap gap-6 border-t border-[#27272A] pt-5 text-xs uppercase tracking-wider text-[#A1A1AA]">
        <span>Rendu 60 Hz mobile &amp; PC</span>
        <span>Compatibilité vérifiée par modèle</span>
      </footer>
    </main>
  );
}