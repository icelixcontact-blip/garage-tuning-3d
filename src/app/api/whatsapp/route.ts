import { NextResponse } from "next/server";
import { FLEET, PAINT_SWATCHES, PaintKey, computePrice, formatPrice, getPaintLabel } from "@/lib/fleet";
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

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") || "local";
  const ip = forwarded.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const locale: Locale = body?.locale === "en" ? "en" : "fr";
    const car = FLEET.find((c) => c.id === String(body?.carId || ""));
    const paint = PAINT_SWATCHES.find((p) => p.id === (body?.paintId as PaintKey));
    const durationIdx = [0, 1, 2].includes(Number(body?.durationIdx))
      ? (Number(body.durationIdx) as 0 | 1 | 2)
      : 0;
    const mileageIdx = [0, 1, 2].includes(Number(body?.mileageIdx))
      ? (Number(body.mileageIdx) as 0 | 1 | 2)
      : 0;

    if (!car || !paint) {
      return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
    }

    const total = computePrice(car, durationIdx, mileageIdx);
    const priceStr = formatPrice(total, locale);
    const paintLabel = getPaintLabel(paint.id, locale);
    const durationLabel = COPY[locale].durationOptions[durationIdx];
    const mileageLabel = COPY[locale].mileageOptions[mileageIdx];

    const message =
      locale === "fr"
        ? `Bonjour, je souhaite réserver via FleetStudio :\n• Véhicule : ${car.brand} ${car.name}\n• Teinte : ${paintLabel}\n• Durée : ${durationLabel}\n• Forfait : ${mileageLabel}\n• Estimation : ${priceStr}`
        : `Hello, I would like to request a booking via FleetStudio:\n• Vehicle: ${car.brand} ${car.name}\n• Finish: ${paintLabel}\n• Duration: ${durationLabel}\n• Mileage: ${mileageLabel}\n• Estimate: ${priceStr}`;

    const rawPhone = (process.env.WHATSAPP_AGENCY_PHONE || "").replace(/[^\d]/g, "");
    const encodedText = encodeURIComponent(message);
    const url = rawPhone
      ? `https://wa.me/${rawPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    return NextResponse.json({ url });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}