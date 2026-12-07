import { COPY, Locale } from "./i18n";

export type PaintKey = "lapiz" | "black" | "white" | "dolphin" | "kings";

export interface PaintSwatch {
  id: PaintKey;
  hex: string;
  metalness: number;
  roughness: number;
}

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: "lapiz", hex: "#1136A8", metalness: 0.52, roughness: 0.18 },
  { id: "black", hex: "#0D0E11", metalness: 0.45, roughness: 0.16 },
  { id: "white", hex: "#EFEFF1", metalness: 0.14, roughness: 0.18 },
  { id: "dolphin", hex: "#595E66", metalness: 0.55, roughness: 0.2 },
  { id: "kings", hex: "#941922", metalness: 0.48, roughness: 0.18 },
];

export interface FleetVehicle {
  id: string;
  brand: string;
  name: string;
  specFr: string;
  specEn: string;
  modelPath: string;
  defaultPaint: PaintKey;
  targetLength: number;
  carouselOff: string;
  carouselOn: string;
  baseRates: [number, number, number]; // 24h, 48h, Week-end
  mileageSupplements: [number, number, number]; // 100km, 250km, Illimité
}

export const FLEET: FleetVehicle[] = [
  {
    id: "bmw-m4-white",
    brand: "BMW",
    name: "M4 Competition",
    specFr: "510 ch · M xDrive",
    specEn: "510 hp · M xDrive",
    modelPath: "/models/m4-hero.glb",
    defaultPaint: "white",
    targetLength: 4.68,
    carouselOff: "/carousel/bmw-m4-white-off.webp",
    carouselOn: "/carousel/bmw-m4-white-on.webp",
    baseRates: [490, 920, 1390],
    mileageSupplements: [0, 120, 340],
  },
  {
    id: "golf-8-r",
    brand: "Volkswagen",
    name: "Golf 8 R",
    specFr: "333 ch · 4Motion",
    specEn: "333 hp · 4Motion",
    modelPath: "/models/golf-8-r.glb",
    defaultPaint: "lapiz",
    targetLength: 4.35,
    carouselOff: "/carousel/golf-8-r-off.webp",
    carouselOn: "/carousel/golf-8-r-on.webp",
    baseRates: [290, 540, 820],
    mileageSupplements: [0, 80, 220],
  },
  {
    id: "bmw-m4-black",
    brand: "BMW",
    name: "M4 Carbon Edition",
    specFr: "510 ch · Pack Carbone",
    specEn: "510 hp · Carbon Pack",
    modelPath: "/models/m4-hero.glb",
    defaultPaint: "black",
    targetLength: 4.68,
    carouselOff: "/carousel/bmw-m4-black-off.webp",
    carouselOn: "/carousel/bmw-m4-black-on.webp",
    baseRates: [520, 980, 1480],
    mileageSupplements: [0, 130, 360],
  },
];

// Golf 8 R placée au centre dès l'ouverture
export const DEFAULT_CAR_INDEX = 1;

export const MIN_RENTAL_DAYS = 1;
export const MAX_RENTAL_DAYS = 14;
export const MIN_MILEAGE_KM = 100;
export const MAX_LIMITED_MILEAGE_KM = 1500;
export const MILEAGE_STEP_KM = 50;
export const UNLIMITED_MILEAGE_VALUE = 1550;

export function computePrice(
  car: FleetVehicle,
  durationIdx: 0 | 1 | 2,
  mileageIdx: 0 | 1 | 2
): number {
  return car.baseRates[durationIdx] + car.mileageSupplements[mileageIdx];
}

export function computeDynamicPrice(
  car: FleetVehicle,
  days: number,
  mileageValue: number
): number {
  const clampedDays = Math.min(
    MAX_RENTAL_DAYS,
    Math.max(MIN_RENTAL_DAYS, Math.round(days))
  );
  const discount = Math.min(0.24, (clampedDays - 1) * 0.018);
  const durationTotal =
    Math.round((car.baseRates[0] * clampedDays * (1 - discount)) / 5) * 5;

  const unlimitedSupplement =
    Math.round((car.mileageSupplements[2] * 1.65) / 10) * 10;
  const maxLimitedSupplement =
    Math.round((unlimitedSupplement * 0.78) / 10) * 10;

  let mileageTotal = 0;
  if (mileageValue > MAX_LIMITED_MILEAGE_KM) {
    mileageTotal = unlimitedSupplement;
  } else if (mileageValue > MIN_MILEAGE_KM) {
    const ratio =
      (mileageValue - MIN_MILEAGE_KM) /
      (MAX_LIMITED_MILEAGE_KM - MIN_MILEAGE_KM);
    mileageTotal = Math.round((ratio * maxLimitedSupplement) / 5) * 5;
  }

  return durationTotal + mileageTotal;
}

export function formatDurationLabel(days: number, locale: Locale): string {
  const d = Math.min(MAX_RENTAL_DAYS, Math.max(MIN_RENTAL_DAYS, Math.round(days)));
  if (locale === "fr") {
    return d === 1 ? "1 jour" : `${d} jours`;
  }
  return d === 1 ? "1 day" : `${d} days`;
}

export function formatMileageLabel(mileageValue: number, locale: Locale): string {
  if (mileageValue > MAX_LIMITED_MILEAGE_KM) {
    return locale === "fr" ? "Illimité" : "Unlimited";
  }
  const formatted = mileageValue.toLocaleString(locale === "fr" ? "fr-FR" : "en-US");
  return `${formatted} km`;
}

export function formatPrice(amount: number, locale: Locale): string {
  return locale === "fr"
    ? `${amount.toLocaleString("fr-FR")} €`
    : `€${amount.toLocaleString("en-US")}`;
}

export function getPaintLabel(id: PaintKey, locale: Locale): string {
  return COPY[locale].colors[id];
}