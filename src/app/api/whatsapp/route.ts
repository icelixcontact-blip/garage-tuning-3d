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

function buildWhatsAppUrl(message: string): string {
  const rawPhone = (process.env.WHATSAPP_AGENCY_PHONE || "").replace(/[^\d]/g, "");
  const encodedText = encodeURIComponent(message);
  return rawPhone
    ? `https://wa.me/${rawPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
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

    if (hasDynamicParams) {
      const days = Math.min(
        MAX_RENTAL_DAYS,
        Math.max(MIN_RENTAL_DAYS, Math.round(Number(body?.days) || MIN_RENTAL_DAYS))
      );
      const rawMileage = Number(body?.mileageValue);
      const mileageValue = Number.isFinite(rawMileage)
        ? Math.min(UNLIMITED_MILEAGE_VALUE, Math.max(MIN_MILEAGE_KM, rawMileage))
        : 250;

      total = computeDynamicPrice(car, days, mileageValue);
      durationLabel = formatDurationLabel(days, locale);
      mileageLabel = formatMileageLabel(mileageValue, locale);
    } else {
      const durationIdx = [0, 1, 2].includes(Number(body?.durationIdx))
        ? (Number(body.durationIdx) as 0 | 1 | 2)
        : 0;
      const mileageIdx = [0, 1, 2].includes(Number(body?.mileageIdx))
        ? (Number(body.mileageIdx) as 0 | 1 | 2)
        : 0;

      total = computePrice(car, durationIdx, mileageIdx);
      durationLabel = COPY[locale].durationOptions[durationIdx];
      mileageLabel = COPY[locale].mileageOptions[mileageIdx];
    }

    const priceStr = formatPrice(total, locale);
    const paintLabel = getPaintLabel(paint.id, locale);

    const message =
      locale === "fr"
        ? `Bonjour, je souhaite réserver via FleetStudio :\n• Véhicule : ${car.brand} ${car.name}\n• Teinte : ${paintLabel}\n• Durée : ${durationLabel}\n• Forfait : ${mileageLabel}\n• Estimation : ${priceStr}`
        : `Hello, I would like to request a booking via FleetStudio:\n• Vehicle: ${car.brand} ${car.name}\n• Finish: ${paintLabel}\n• Duration: ${durationLabel}\n• Mileage: ${mileageLabel}\n• Estimate: ${priceStr}`;

    return NextResponse.json({ url: buildWhatsAppUrl(message) });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}