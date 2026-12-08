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

export interface Vehicle {
  id: string;
  brand: string;
  model: string;
  specs: string;
  specsEn?: string;
  basePrice: number;
  previewImage: string;
  model3dPath: string;
  colors: PaintKey[];
  targetLength?: number;
  baseRates?: [number, number, number];
  mileageSupplements?: [number, number, number];
}

export const SHOWROOM_BG_IMAGE = "/cars/showroom-bg.jpg";

/**
 * Pour ajouter un véhicule au showroom :
 * 1. Ajoutez son image de face détourée dans `/public/cars/`
 * 2. Ajoutez un objet dans le tableau `vehicles` ci-dessous.
 * Le carrousel boucle automatiquement (modulo) quelle que soit la taille du tableau.
 */
export const vehicles: Vehicle[] = [
  {
    id: "golf-8-r",
    brand: "Volkswagen",
    model: "Golf 8 R",
    specs: "333 ch · 4Motion",
    specsEn: "333 hp · 4Motion",
    basePrice: 290,
    previewImage: "/cars/golf-8-r.png",
    model3dPath: "/models/golf-8-r.glb",
    colors: ["lapiz", "black", "white", "dolphin", "kings"],
    targetLength: 4.35,
    baseRates: [290, 540, 820],
    mileageSupplements: [0, 80, 220],
  },
  {
    id: "bmw-m4",
    brand: "BMW",
    model: "M4 Competition",
    specs: "510 ch · M xDrive",
    specsEn: "510 hp · M xDrive",
    basePrice: 490,
    previewImage: "/cars/bmw-m4.png",
    model3dPath: "/models/m4-hero.glb",
    colors: ["dolphin", "black", "white", "lapiz", "kings"],
    targetLength: 4.68,
    baseRates: [490, 920, 1390],
    mileageSupplements: [0, 120, 340],
  },
];

export const DEFAULT_VEHICLE_INDEX = 0;