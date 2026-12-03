import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";

export default function HomePage() {
  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#09090B]">
      {/* Visuel garage 16:9 plein écran */}
      <div className="absolute inset-0">
        <Image
          src="/images/hero-garage.jpg"
          alt="Garage Tuning 3D — BMW M4 préparée"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_62%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/35 to-[#09090B]/60" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/85 via-[#09090B]/20 to-transparent" />
      </div>

      {/* Header transparent */}
      <header className="relative z-20 flex items-center justify-between px-6 py-5 sm:px-10">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-[#EF4444]">
            <Wrench className="h-4 w-4 text-[#FAFAFA]" aria-hidden="true" />
          </span>
          <span className="text-sm font-black italic uppercase tracking-wider text-[#FAFAFA]">
            ATELIER 3D
          </span>
        </div>
        <Link
          href="/login"
          className="min-h-[40px] inline-flex items-center text-xs font-semibold uppercase tracking-wider text-[#D4D4D8] transition-colors hover:text-[#FAFAFA]"
        >
          Connexion
        </Link>
      </header>

      {/* Bloc titre + CTA bas gauche */}
      <section className="absolute inset-x-0 bottom-0 z-20 px-6 pb-8 pt-16 sm:px-10 sm:pb-12">
        <div className="max-w-xl">
          <h1 className="text-3xl font-black italic leading-[1.05] tracking-tight uppercase text-[#FAFAFA] sm:text-5xl">
            PRÉPARE TA CAISSE EN 3D.
          </h1>
          <p className="mt-3 text-sm text-[#D4D4D8] sm:text-base">
            Peinture, jantes, diffuseur et échappement en temps réel. Chiffrage instantané.
          </p>
          <Link
            href="/garage"
            className="mt-5 inline-flex min-h-[48px] items-center gap-2.5 rounded-lg bg-[#EF4444] px-6 py-3.5 text-xs font-black italic uppercase tracking-wider text-[#FAFAFA] transition-transform duration-150 active:scale-[0.97] hover:bg-[#DC2626] sm:text-sm"
          >
            ENTRER DANS LE GARAGE
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}