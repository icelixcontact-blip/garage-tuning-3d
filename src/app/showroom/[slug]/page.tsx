"use client";

import dynamic from "next/dynamic";
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Calendar } from "lucide-react";
import {
  FLEET,
  FleetVehicle,
  MAX_RENTAL_DAYS,
  MILEAGE_STEP_KM,
  MIN_MILEAGE_KM,
  MIN_RENTAL_DAYS,
  PAINT_SWATCHES,
  PaintKey,
  UNLIMITED_MILEAGE_VALUE,
  computeDynamicPrice,
  formatDurationLabel,
  formatMileageLabel,
  formatPrice,
  getPaintLabel,
} from "@/lib/fleet";
import {
  AgencyRecord,
  DEFAULT_ONBOARDING_FLEET,
  insertWhatsAppBookingRequest,
  isSupabaseConfigured,
  loadLocalAgency,
  supabase,
} from "@/lib/supabase";
import { fetchShowroomFleet } from "@/lib/vehicles-db";

const StudioScene = dynamic(
  () => import("@/components/studio/StudioScene").then((m) => m.StudioScene),
  { ssr: false }
);

function getDefaultStartEnd(daysCount: number): { start: string; end: string } {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  now.setHours(now.getHours() + 1);
  const end = new Date(now.getTime() + daysCount * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  return { start: fmt(now), end: fmt(end) };
}

export default function AgencyShowroomPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "mon-agence";

  const [agency, setAgency] = useState<AgencyRecord | null>(null);
  const [selectedCarIdx, setSelectedCarIdx] = useState(0);
  const [paintId, setPaintId] = useState<PaintKey>("lapiz");
  const [days, setDays] = useState<number>(1);
  const [mileageValue, setMileageValue] = useState<number>(250);
  const [startDateTime, setStartDateTime] = useState<string>(
    () => getDefaultStartEnd(1).start
  );
  const [endDateTime, setEndDateTime] = useState<string>(
    () => getDefaultStartEnd(1).end
  );
  const [sendingWa, setSendingWa] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);
  const [dbFleet, setDbFleet] = useState<FleetVehicle[] | null>(null);

  // Véhicules actifs (show_in_showroom = true) depuis `vehicles` ; fallback sur l'ancienne flotte si vide
  useEffect(() => {
    if (!agency?.id) return;
    let cancelled = false;
    fetchShowroomFleet(agency.id).then((f) => {
      if (!cancelled) setDbFleet(f);
    });
    return () => {
      cancelled = true;
    };
  }, [agency?.id]);

  useEffect(() => {
    async function fetchAgency() {
      if (isSupabaseConfigured) {
        const { data } = await supabase
          .from("agencies")
          .select("*")
          .eq("slug", slug)
          .maybeSingle();
        if (data) {
          setAgency(data as AgencyRecord);
          return;
        }
      }
      const local = loadLocalAgency();
      if (local) {
        setAgency(local);
      } else {
        setAgency({
          id: "00000000-0000-0000-0000-000000000001",
          user_id: "00000000-0000-0000-0000-000000000001",
          name: "Mon Agence FleetStudio",
          slug,
          whatsapp_phone: "+33600000000",
          logo_url: null,
          fleet: DEFAULT_ONBOARDING_FLEET,
          is_unlocked: true,
        });
      }
    }
    fetchAgency();
  }, [slug]);

  const agencyFleet: FleetVehicle[] = useMemo(() => {
    if (dbFleet && dbFleet.length > 0) return dbFleet;
    const cfg = agency?.fleet ?? DEFAULT_ONBOARDING_FLEET;
    const priceMap = new Map(
      cfg.filter((f) => f.enabled).map((f) => [f.id, f.pricePerDay])
    );
    const list = FLEET.filter((c) => priceMap.has(c.id)).map((c) => {
      const customBase = priceMap.get(c.id) ?? c.basePrice;
      return {
        ...c,
        basePrice: customBase,
        baseRates: [
          customBase,
          Math.round((customBase * 1.88) / 10) * 10,
          Math.round((customBase * 2.84) / 10) * 10,
        ] as [number, number, number],
      };
    });
    return list.length > 0 ? list : FLEET;
  }, [agency, dbFleet]);

  const activeCar = agencyFleet[selectedCarIdx % agencyFleet.length] ?? FLEET[0];

  useEffect(() => {
    if (activeCar) {
      setPaintId(activeCar.defaultPaint);
    }
  }, [activeCar]);

  // Recalcule la durée en jours lorsque l'utilisateur change les dates/heures
  const handleStartChange = (val: string) => {
    setStartDateTime(val);
    const s = new Date(val).getTime();
    const e = new Date(endDateTime).getTime();
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      const diffDays = Math.max(
        MIN_RENTAL_DAYS,
        Math.min(MAX_RENTAL_DAYS, Math.ceil((e - s) / (24 * 60 * 60 * 1000)))
      );
      setDays(diffDays);
    }
  };

  const handleEndChange = (val: string) => {
    setEndDateTime(val);
    const s = new Date(startDateTime).getTime();
    const e = new Date(val).getTime();
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      const diffDays = Math.max(
        MIN_RENTAL_DAYS,
        Math.min(MAX_RENTAL_DAYS, Math.ceil((e - s) / (24 * 60 * 60 * 1000)))
      );
      setDays(diffDays);
    }
  };
  const handleDaysChange = (newDays: number) => {
    setDays(newDays);
    const s = new Date(startDateTime);
    if (!Number.isNaN(s.getTime())) {
      const e = new Date(s.getTime() + newDays * 24 * 60 * 60 * 1000);
      const pad = (n: number) => String(n).padStart(2, "0");
      setEndDateTime(
        `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(e.getDate())}T${pad(
          e.getHours()
        )}:${pad(e.getMinutes())}`
      );
    }
  };

  const totalPrice = computeDynamicPrice(activeCar, days, mileageValue);
  const availableSwatches = PAINT_SWATCHES.filter((s) =>
    activeCar.colors.includes(s.id)
  );

  // Au clic sur "Réserver sur WhatsApp" :
  // 1) Insère un créneau dans `bookings` avec `status: 'requested'`, la voiture et les dates/heures choisies.
  // 2) Ouvre le lien WhatsApp pré-rempli avec le récapitulatif.
  const handleBookOnWhatsApp = async () => {
    if (sendingWa || !activeCar) return;
    setSendingWa(true);
    setBookingFeedback(null);

    try {
      const startIso = new Date(startDateTime).toISOString();
      const endIso = new Date(endDateTime).toISOString();

      const insertRes = await insertWhatsAppBookingRequest({
        agencyId: agency?.id,
        carId: activeCar.id,
        carName: `${activeCar.brand} ${activeCar.name}`,
        startTime: startIso,
        endTime: endIso,
        paint: paintId,
        totalPrice,
      });

      if (insertRes.error) {
        setBookingFeedback(insertRes.error);
        return;
      }

      const res = await fetch("/api/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyId: agency?.id,
          agencyPhone: agency?.whatsapp_phone,
          carId: activeCar.id,
          paintId,
          days,
          mileageValue,
          startTime: startIso,
          endTime: endIso,
          customTotal: totalPrice,
          skipDbInsert: true,
          locale: "fr",
        }),
      });
      const data = await res.json();
      if (data?.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
      setBookingFeedback("Créneau enregistré dans le planning (Demandée).");
    } finally {
      setSendingWa(false);
    }
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#050608] text-white select-none">
      {/* Scène Configurateur 3D temps réel */}
      <div className="fixed inset-0 z-10">
        <StudioScene
          vehicle={activeCar}
          vehicles={agencyFleet}
          paintId={paintId}
          headlightsOn={true}
          active={true}
        />
      </div>

      {/* Header Agence */}
      <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-3 px-4 sm:px-10">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-[12px] text-white/65 transition-colors hover:text-white sm:min-h-0 sm:gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="sm:hidden">Retour</span>
            <span className="hidden sm:inline">Planning Agence</span>
          </Link>
          <span className="text-white/20">|</span>
          <div className="flex min-w-0 items-center gap-2">
            {agency?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={agency.logo_url}
                alt={agency.name}
                className="h-7 w-7 shrink-0 rounded-md border border-white/15 bg-black object-contain p-0.5"
              />
            ) : null}
            <span className="truncate text-[13px] font-medium tracking-wide text-white">
              {agency?.name || "Showroom 3D"}
            </span>
          </div>
        </div>

        {/* Sélecteur rapide des voitures de l'agence (desktop) */}
        <div className="hidden items-center gap-2 md:flex">
          {agencyFleet.map((car, idx) => (
            <button
              key={car.id}
              type="button"
              onClick={() => setSelectedCarIdx(idx)}
              className={`rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-all ${
                idx === selectedCarIdx % agencyFleet.length
                  ? "bg-white font-semibold text-[#050608]"
                  : "border border-white/15 bg-black/50 text-white/75 hover:border-white/40 hover:text-white"
              }`}
            >
              {car.name}
            </button>
          ))}
        </div>
      </header>

      {/* Sélecteur rapide des voitures sur mobile */}
      <div className="pointer-events-auto fixed inset-x-0 top-16 z-30 flex items-center gap-2 overflow-x-auto px-4 py-1 md:hidden">
        {agencyFleet.map((car, idx) => (
          <button
            key={car.id}
            type="button"
            onClick={() => setSelectedCarIdx(idx)}
            className={`min-h-[36px] shrink-0 rounded-full px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-all ${
              idx === selectedCarIdx % agencyFleet.length
                ? "bg-white font-semibold text-[#050608]"
                : "border border-white/15 bg-black/70 text-white/80 backdrop-blur-sm"
            }`}
          >
            {car.name}
          </button>
        ))}
      </div>

      {/* Pastilles peinture en bas au centre (desktop) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-7 z-30 hidden flex-col items-center gap-3 px-4 md:flex">
        <div className="pointer-events-auto flex items-center gap-3.5">
          {availableSwatches.map((swatch) => {
            const selected = swatch.id === paintId;
            const label = getPaintLabel(swatch.id, "fr");
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setPaintId(swatch.id)}
                title={label}
                style={{ backgroundColor: swatch.hex }}
                className={`h-6 w-6 rounded-full transition-transform ${
                  selected
                    ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#050608]"
                    : "opacity-80 ring-1 ring-white/20 hover:opacity-100"
                }`}
              />
            );
          })}
        </div>
        <span className="text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]">
          {getPaintLabel(paintId, "fr")}
        </span>
      </div>

      {/* Panneau latéral droit (desktop) / bottom sheet plein écran largeur (mobile) */}
      <aside className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex max-h-[48dvh] w-full flex-col gap-3.5 overflow-y-auto overscroll-contain rounded-t-2xl border-t border-white/15 bg-[#050608]/95 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md md:inset-x-auto md:bottom-auto md:right-10 md:top-1/2 md:max-h-[calc(100dvh-5rem)] md:w-[276px] md:-translate-y-1/2 md:gap-4 md:rounded-2xl md:border md:border-white/10 md:bg-[#050608]/85 md:p-5">
        {/* Pastilles peinture (mobile) */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 md:hidden">
          <div className="flex items-center gap-2.5">
            {availableSwatches.map((swatch) => {
              const selected = swatch.id === paintId;
              const label = getPaintLabel(swatch.id, "fr");
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setPaintId(swatch.id)}
                  title={label}
                  aria-label={label}
                  style={{ backgroundColor: swatch.hex }}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    selected
                      ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#050608]"
                      : "opacity-80 ring-1 ring-white/25"
                  }`}
                />
              );
            })}
          </div>
          <span className="truncate text-[11px] uppercase tracking-[0.12em] text-[#8A8A8E]">
            {getPaintLabel(paintId, "fr")}
          </span>
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#8A8A8E]">
            {activeCar.brand}
          </p>
          <h1 className="mt-0.5 text-[20px] font-normal text-white">
            {activeCar.name}
          </h1>
          <p className="text-[12px] text-white/60">
            {activeCar.basePrice} € / jour
          </p>
        </div>

        {/* Dates et heures choisies */}
        <div className="flex flex-col gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]">
            <Calendar className="h-3.5 w-3.5" />
            <span>Départ</span>
          </label>
          <input
            type="datetime-local"
            value={startDateTime}
            onChange={(e) => handleStartChange(e.target.value)}
            className="h-11 w-full rounded-lg border border-white/15 bg-[#0A0C10] px-3 text-base text-white focus:border-white/50 focus:outline-none md:h-9 md:px-2.5 md:text-[12px]"
          />

          <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]">
            <Calendar className="h-3.5 w-3.5" />
            <span>Retour</span>
          </label>
          <input
            type="datetime-local"
            value={endDateTime}
            onChange={(e) => handleEndChange(e.target.value)}
            className="h-11 w-full rounded-lg border border-white/15 bg-[#0A0C10] px-3 text-base text-white focus:border-white/50 focus:outline-none md:h-9 md:px-2.5 md:text-[12px]"
          />
        </div>

        {/* Durée */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="text-[#8A8A8E]">Durée</span>
            <span className="font-medium tabular-nums text-white">
              {formatDurationLabel(days, "fr")}
            </span>
          </div>
          <input
            type="range"
            min={MIN_RENTAL_DAYS}
            max={MAX_RENTAL_DAYS}
            step={1}
            value={days}
            onChange={(e) => handleDaysChange(Number(e.target.value))}
            className="studio-slider"
          />
        </div>

        {/* Kilométrage */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="text-[#8A8A8E]">Kilométrage</span>
            <span className="font-medium tabular-nums text-white">
              {formatMileageLabel(mileageValue, "fr")}
            </span>
          </div>
          <input
            type="range"
            min={MIN_MILEAGE_KM}
            max={UNLIMITED_MILEAGE_VALUE}
            step={MILEAGE_STEP_KM}
            value={mileageValue}
            onChange={(e) => setMileageValue(Number(e.target.value))}
            className="studio-slider"
          />
        </div>

        {/* Estimation + Bouton "Réserver sur WhatsApp" */}
        <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[12px] text-[#8A8A8E]">Estimation</span>
            <span className="text-[24px] font-normal tabular-nums text-white">
              {formatPrice(totalPrice, "fr")}
            </span>
          </div>

          {bookingFeedback && (
            <p className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/85">
              {bookingFeedback}
            </p>
          )}

          <button
            type="button"
            disabled={sendingWa}
            onClick={handleBookOnWhatsApp}
            className="h-11 w-full shrink-0 rounded-full bg-white px-4 text-[13px] font-semibold tracking-[0.04em] text-[#050608] transition-all hover:bg-white/90 active:scale-[0.98] disabled:opacity-50 md:h-10 md:text-[12px] md:tracking-[0.06em]"
          >
            {sendingWa ? "Ouverture..." : "Réserver sur WhatsApp"}
          </button>
        </div>
      </aside>
    </div>
  );
}