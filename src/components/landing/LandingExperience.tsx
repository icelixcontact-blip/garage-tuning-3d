"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SELECTION, getSelectedParts } from "@/data/catalog";
import { LANDING_PAINTS } from "./paints";
import { LandingHeader } from "./LandingHeader";
import { ModelBadge } from "./ModelBadge";
import { PaintDock } from "./PaintDock";

const LandingCanvas = dynamic(
  () => import("./LandingCanvas").then((module) => module.LandingCanvas),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-[#09090B]" />,
  }
);

const STAGES = [
  {
    index: "01",
    title: "Portière ouverte.",
    copy: "L'habitacle s'illumine.",
  },
  {
    index: "02",
    title: "Quatre sorties.",
    copy: "Le souffle avant le départ.",
  },
  {
    index: "03",
    title: "Le garage est ouvert.",
    copy: "Configure ta M4 pièce par pièce.",
  },
] as const;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function LandingExperience() {
  const containerRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const titleRef = useRef<HTMLDivElement>(null);

  const [act, setAct] = useState(0);
  const [stage, setStage] = useState(0);
  const [paintIndex, setPaintIndex] = useState(0);

  const lastActRef = useRef(0);
  const lastStageRef = useRef(0);
  const lastPaintRef = useRef(0);
  const lastScrollPaintRef = useRef(0);
  const manualPaintRef = useRef(false);

  const budget = useMemo(
    () => getSelectedParts(DEFAULT_SELECTION).reduce((sum, part) => sum + part.price, 0),
    []
  );

  useEffect(() => {
    let revert: (() => void) | undefined;
    let cancelled = false;

    async function setup() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);

      const trigger = containerRef.current;
      if (cancelled || !trigger) return;

      gsap.registerPlugin(ScrollTrigger);

      const progress = { value: 0 };
      const context = gsap.context(() => {
        gsap.to(progress, {
          value: 1,
          ease: "none",
          scrollTrigger: {
            trigger,
            start: "top top",
            end: "bottom bottom",
            scrub: 1.2,
            invalidateOnRefresh: true,
          },
          onUpdate: () => {
            const p = progress.value;
            progressRef.current = p;

            const title = titleRef.current;
            if (title) {
              const fade = 1 - smoothstep(0.01, 0.11, p);
              title.style.opacity = String(fade);
              title.style.transform = `translate3d(0, ${-28 * (1 - fade)}px, 0)`;
            }

            const nextAct = p < 0.2 ? 0 : p < 0.45 ? 1 : p < 0.7 ? 2 : 3;
            if (nextAct !== lastActRef.current) {
              lastActRef.current = nextAct;
              setAct(nextAct);
            }

            if (nextAct === 1) {
              const nextPaint = p < 0.27 ? 0 : p < 0.34 ? 1 : p < 0.41 ? 2 : 3;
              if (nextPaint !== lastScrollPaintRef.current) {
                // Le clic reste actif tant que le scroll ne franchit pas le palier suivant.
                lastScrollPaintRef.current = nextPaint;
                manualPaintRef.current = false;
                if (nextPaint !== lastPaintRef.current) {
                  lastPaintRef.current = nextPaint;
                  setPaintIndex(nextPaint);
                }
              }
            }

            if (nextAct === 3) {
              const nextStage = p < 0.8 ? 0 : p < 0.92 ? 1 : 2;
              if (nextStage !== lastStageRef.current) {
                lastStageRef.current = nextStage;
                setStage(nextStage);
              }
            }
          },
        });
      }, containerRef);

      revert = () => context.revert();
      ScrollTrigger.refresh();
    }

    void setup();

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  function handleSelectPaint(index: number) {
    manualPaintRef.current = true;
    lastPaintRef.current = index;
    setPaintIndex(index);
  }

  const activePaint = LANDING_PAINTS[paintIndex] ?? LANDING_PAINTS[0];

  return (
    <main
      ref={containerRef}
      data-act={act}
      data-paint={activePaint.id}
      className="relative h-[600vh] w-full bg-[#09090B]"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <LandingCanvas progressRef={progressRef} paintIndex={paintIndex} />
        </div>

        {/* Acte 1 — titre hero qui s'efface au scroll. */}
        <div
          ref={titleRef}
          className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center px-6 pt-[22vh] text-center will-change-[opacity,transform] sm:pt-[19vh]"
        >
          <h1 className="max-w-4xl text-[clamp(2.15rem,7vw,5.4rem)] font-semibold uppercase leading-[0.9] tracking-[-0.045em] text-[#FAFAFA] [text-shadow:0_2px_40px_rgba(9,9,11,0.85)]">
            Prépare ta caisse en 3D.
          </h1>
          <p className="mt-6 text-[9px] font-medium uppercase tracking-[0.42em] text-[#71717A] sm:text-[10px]">
            Scroll pour explorer ↓
          </p>
        </div>

        {/* Acte 4 — split-screen : phrases à gauche, scène réaliste à droite. */}
        <section
          aria-hidden={act !== 3}
          className={`absolute inset-y-0 left-0 z-20 flex w-full flex-col justify-end px-6 pb-28 transition-opacity duration-700 lg:w-[47%] lg:justify-center lg:px-14 lg:pb-0 ${
            act === 3 ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/92 to-transparent lg:bg-gradient-to-r lg:from-[#09090B] lg:via-[#09090B]/94 lg:to-transparent" />

          <div className="relative max-w-md">
            <div className="relative h-48 sm:h-44">
              {STAGES.map((item, index) => {
                const visible = act === 3 && stage === index;
                return (
                  <div
                    key={item.index}
                    aria-hidden={!visible}
                    className={`absolute inset-0 transition-all duration-500 ${
                      visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                    }`}
                  >
                    <p className="text-[10px] font-medium uppercase tracking-[0.4em] text-[#0EA5E9]">
                      {item.index}
                    </p>
                    <h2 className="mt-3 text-2xl font-semibold uppercase leading-[0.95] tracking-[-0.02em] text-[#FAFAFA] sm:text-4xl">
                      {item.title}
                    </h2>
                    <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#A1A1AA]">
                      {item.copy}
                    </p>

                    {index === 2 && (
                      <Link
                        href="/garage"
                        tabIndex={visible ? 0 : -1}
                        className={`mt-6 inline-flex items-center gap-2 rounded-full bg-[#0EA5E9] px-6 py-3 text-[11px] font-bold uppercase tracking-[0.22em] text-[#09090B] transition-all duration-300 hover:bg-[#38BDF8] ${
                          visible ? "pointer-events-auto" : "pointer-events-none"
                        }`}
                      >
                        Entrer dans le garage <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      <LandingHeader budget={budget} />
      <ModelBadge paint={activePaint} />
      <PaintDock activeIndex={paintIndex} onSelect={handleSelectPaint} />
    </main>
  );
}
