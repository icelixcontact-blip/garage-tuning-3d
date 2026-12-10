import { NextResponse } from "next/server";
import {
  FLEET,
  MAX_RENTAL_DAYS,
  MIN_MILEAGE_KM,
  MIN_RENTAL_DAYS,
  PAINT_SWATCHES,
  PaintKey,
  UNLIMITED_MILEAGE_VALUE,
  computeDynamicPrice,
  computePrice,
  formatDurationLabel,
  formatMileageLabel,
  formatPrice,
  getPaintLabel,
} from "@/lib/fleet";
import { COPY, Locale } from "@/lib/i18n";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const RATE_WINDOW_MS = 60_000;
const MAX_REQ_PER_WINDOW = 15;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REQ_PER_WINDOW) return false;
  entry.count += 1;
  return true;
}

function buildWhatsAppUrl(message: string, customPhone?: string): string {
  const rawPhone = (customPhone || process.env.WHATSAPP_AGENCY_PHONE || "").replace(
    /[^\d]/g,
    ""
  );
  const encodedText = encodeURIComponent(message);
  return rawPhone
    ? `https://wa.me/${rawPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

function formatDateSlot(iso: string | undefined, locale: Locale): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(locale === "fr" ? "fr-FR" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") || "local";
  const ip = forwarded.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const locale: Locale = body?.locale === "en" ? "en" : "fr";

    if (body?.type === "onboarding") {
      const onboardingMessage =
        locale === "fr"
          ? "Bonjour, je souhaite créer un showroom 3D FleetStudio pour mon agence de location."
          : "Hello, I would like to create a FleetStudio 3D showroom for my rental agency.";
      return NextResponse.json({ url: buildWhatsAppUrl(onboardingMessage) });
    }

    const car = FLEET.find((c) => c.id === String(body?.carId || ""));
    const paint = PAINT_SWATCHES.find((p) => p.id === (body?.paintId as PaintKey));

    if (!car || !paint) {
      return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
    }

    const hasDynamicParams =
      body?.days !== undefined || body?.mileageValue !== undefined;

    let total: number;
    let durationLabel: string;
    let mileageLabel: string;
    let resolvedDays = 1;

    if (hasDynamicParams) {
      const days = Math.min(
        MAX_RENTAL_DAYS,
        Math.max(MIN_RENTAL_DAYS, Math.round(Number(body?.days) || MIN_RENTAL_DAYS))
      );
      resolvedDays = days;
      const rawMileage = Number(body?.mileageValue);
      const mileageValue = Number.isFinite(rawMileage)
        ? Math.min(UNLIMITED_MILEAGE_VALUE, Math.max(MIN_MILEAGE_KM, rawMileage))
        : 250;

      total =
        typeof body?.customTotal === "number" && body.customTotal > 0
          ? body.customTotal
          : computeDynamicPrice(car, days, mileageValue);
      durationLabel = formatDurationLabel(days, locale);
      mileageLabel = formatMileageLabel(mileageValue, locale);
    } else {
      const durationIdx = [0, 1, 2].includes(Number(body?.durationIdx))
        ? (Number(body.durationIdx) as 0 | 1 | 2)
        : 0;
      const mileageIdx = [0, 1, 2].includes(Number(body?.mileageIdx))
        ? (Number(body.mileageIdx) as 0 | 1 | 2)
        : 0;

      resolvedDays = durationIdx === 0 ? 1 : durationIdx === 1 ? 2 : 3;
      total = computePrice(car, durationIdx, mileageIdx);
      durationLabel = COPY[locale].durationOptions[durationIdx];
      mileageLabel = COPY[locale].mileageOptions[mileageIdx];
    }

    // Calcul des dates de début et de fin du créneau
    const now = new Date();
    const startIso =
      typeof body?.startTime === "string" && body.startTime
        ? new Date(body.startTime).toISOString()
        : now.toISOString();
    const endIso =
      typeof body?.endTime === "string" && body.endTime
        ? new Date(body.endTime).toISOString()
        : new Date(
            new Date(startIso).getTime() + resolvedDays * 24 * 60 * 60 * 1000
          ).toISOString();

    // Insertion dans la table `bookings` de Supabase avec status = 'requested'
    if (!body?.skipDbInsert && isSupabaseConfigured) {
      const agencyId =
        body?.agencyId ||
        process.env.NEXT_PUBLIC_DEFAULT_AGENCY_ID ||
        "00000000-0000-0000-0000-000000000001";

      await supabase.from("bookings").insert({
        agency_id: agencyId,
        car_id: car.id,
        car_name: `${car.brand} ${car.name}`,
        start_time: startIso,
        end_time: endIso,
        status: "requested",
        paint: paint.id,
        total_price: total,
        client_name: "Client WhatsApp",
      });
    }

    const priceStr = formatPrice(total, locale);
    const paintLabel = getPaintLabel(paint.id, locale);
    const startFormatted = formatDateSlot(startIso, locale);
    const endFormatted = formatDateSlot(endIso, locale);

    const dateLineFr =
      startFormatted && endFormatted
        ? `\n• Créneau : du ${startFormatted} au ${endFormatted}`
        : "";
    const dateLineEn =
      startFormatted && endFormatted
        ? `\n• Slot: from ${startFormatted} to ${endFormatted}`
        : "";

    const message =
      locale === "fr"
        ? `Bonjour, je souhaite réserver via FleetStudio :\n• Véhicule : ${car.brand} ${car.name}\n• Teinte : ${paintLabel}\n• Durée : ${durationLabel}${dateLineFr}\n• Forfait : ${mileageLabel}\n• Estimation : ${priceStr}`
        : `Hello, I would like to request a booking via FleetStudio:\n• Vehicle: ${car.brand} ${car.name}\n• Finish: ${paintLabel}\n• Duration: ${durationLabel}${dateLineEn}\n• Mileage: ${mileageLabel}\n• Estimate: ${priceStr}`;

    return NextResponse.json({
      url: buildWhatsAppUrl(
        message,
        typeof body?.agencyPhone === "string" ? body.agencyPhone : undefined
      ),
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}