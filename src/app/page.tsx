import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";

export default function HomePage() {
  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#09090B] px-6 py-10 sm:px-12">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EF4444]">
            <Wrench className="h-4 w-4 text-[#FAFAFA]" />
          </span>
          <span className="text-sm font-semibold tracking-wider uppercase text-[#FAFAFA]">
            ATELIER 3D
          </span>
        </div>
        <Link
          href="/login"
          className="text-sm font-medium text-[#A1A1AA] transition-colors hover:text-[#FAFAFA]"
        >
          Connexion
        </Link>
      </header>

      <section className="mx-auto flex max-w-2xl flex-col items-start gap-6 py-16">
        <span className="rounded border border-[#27272A] bg-[#18181B] px-3 py-1 text-xs font-medium uppercase tracking-widest text-[#A1A1AA]">
          Garage sombre • Temps réel 60 Hz
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-[#FAFAFA] sm:text-6xl">
          Prépare ta caisse en 3D avant d&apos;acheter une seule pièce.
        </h1>
        <p className="max-w-xl text-base text-[#A1A1AA] sm:text-lg">
          Teste peinture, jantes, diffuseur et échappement directement sur le véhicule.
          Vois le budget total évoluer à chaque clic.
        </p>

        <Link
          href="/garage"
          className="mt-2 inline-flex items-center gap-3 rounded-lg bg-[#EF4444] px-6 py-4 text-base font-semibold text-[#FAFAFA] transition-transform active:scale-[0.98] hover:bg-[#DC2626]"
        >
          Configurer ma voiture
          <ArrowRight className="h-5 w-5" />
        </Link>
      </section>

      <footer className="flex flex-wrap gap-6 border-t border-[#27272A] pt-6 text-xs text-[#A1A1AA]">
        <span>Chiffrage pièces en direct</span>
        <span>Rendu WebGL optimisé mobile &amp; PC</span>
      </footer>
    </main>
  );
}
