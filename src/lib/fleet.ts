import { COPY, Locale } from "./i18n";
import {
  DEFAULT_VEHICLE_INDEX,
  HeadlightCoords,
  PAINT_SWATCHES,
  PaintKey,
  PaintSwatch,
  SHOWROOM_BG_IMAGE,
  Vehicle,
  vehicles,
} from "@/data/vehicles";

export { PAINT_SWATCHES, SHOWROOM_BG_IMAGE, vehicles };
export type { HeadlightCoords, PaintKey, PaintSwatch, Vehicle };

export interface FleetVehicle {
  id: string;
  brand: string;
  name: string;
  specFr: string;
  specEn: string;
  basePrice: number;
  frontImage: string;
  sideImage: string;
  headlights: HeadlightCoords;
  previewImage: string;
  modelPath: string;
  defaultPaint: PaintKey;
  colors: PaintKey[];
  targetLength: number;
  baseRates: [number, number, number]; // 24h, 48h, Week-end
  mileageSupplements: [number, number, number]; // 100km, 250km, Illimité
}

function toFleetVehicle(v: Vehicle): FleetVehicle {
  const baseRates: [number, number, number] = v.baseRates ?? [
    v.basePrice,
    Math.round((v.basePrice * 1.88) / 10) * 10,
    Math.round((v.basePrice * 2.84) / 10) * 10,
  ];
  const mileageSupplements: [number, number, number] = v.mileageSupplements ?? [
    0,
    Math.round((v.basePrice * 0.25) / 10) * 10,
    Math.round((v.basePrice * 0.7) / 10) * 10,
  ];

  return {
    id: v.id,
    brand: v.brand,
    name: v.model,
    specFr: v.specs,
    specEn: v.specsEn ?? v.specs,
    basePrice: v.basePrice,
    frontImage: v.frontImage,
    sideImage: v.sideImage,
    headlights: v.headlights,
    previewImage: v.previewImage,
    modelPath: v.model3dPath,
    defaultPaint: v.colors[0] ?? "black",
    colors: v.colors.length > 0 ? v.colors : ["black"],
    targetLength: v.targetLength ?? 4.5,
    baseRates,
    mileageSupplements,
  };
}

export const FLEET: FleetVehicle[] = vehicles.map(toFleetVehicle);

export const DEFAULT_CAR_INDEX =
  FLEET.length > 0 ? DEFAULT_VEHICLE_INDEX % FLEET.length : 0;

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