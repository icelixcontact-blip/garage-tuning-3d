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

export interface HeadlightCoords {
  top: string;
  leftX: string;
  rightX: string;
}

export interface Vehicle {
  id: string;
  brand: string;
  model: string;
  specs: string;
  specsEn?: string;
  basePrice: number;
  frontImage: string;
  sideImage: string;
  headlights: HeadlightCoords;
  previewImage: string;
  model3dPath: string;
  colors: PaintKey[];
  targetLength?: number;
  baseRates?: [number, number, number];
  mileageSupplements?: [number, number, number];
}

export const SHOWROOM_BG_IMAGE = "/images/garage/garage-bg.jpg";

/**
 * Pour ajouter un véhicule au showroom :
 * 1. Ajoutez ses images de face et de trois quarts dans `/public/images/garage/`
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
    frontImage: "/images/garage/golf-front.png",
    sideImage: "/images/garage/golf-angle.png",
    headlights: { top: "54.7%", leftX: "27.8%", rightX: "72.3%" },
    previewImage: "/images/garage/golf-front.png",
    model3dPath: "/models/golf-8-r.glb",
    colors: ["lapiz", "black", "white", "dolphin", "kings"],
    targetLength: 4.35,
    baseRates: [290, 540, 820],
    mileageSupplements: [0, 80, 220],
  },
  {
    id: "porsche-911",
    brand: "Porsche",
    model: "911 Turbo S",
    specs: "650 ch · PDK",
    specsEn: "650 hp · PDK",
    basePrice: 890,
    frontImage: "/images/garage/porsche-front.png",
    sideImage: "/images/garage/porsche-angle.png",
    headlights: { top: "49.1%", leftX: "24.7%", rightX: "74.9%" },
    previewImage: "/images/garage/porsche-front.png",
    model3dPath: "/models/porsche-911.glb",
    colors: ["black", "dolphin", "white", "lapiz", "kings"],
    targetLength: 4.52,
    baseRates: [890, 1650, 2490],
    mileageSupplements: [0, 180, 490],
  },
  {
    id: "bmw-m4",
    brand: "BMW",
    model: "M4 Competition",
    specs: "510 ch · M xDrive",
    specsEn: "510 hp · M xDrive",
    basePrice: 490,
    frontImage: "/images/garage/bmw-front.png",
    sideImage: "/images/garage/bmw-angle.png",
    headlights: { top: "54.2%", leftX: "26.1%", rightX: "73.8%" },
    previewImage: "/images/garage/bmw-front.png",
    model3dPath: "/models/m4-hero.glb",
    colors: ["black", "dolphin", "white", "lapiz", "kings"],
    targetLength: 4.68,
    baseRates: [490, 920, 1390],
    mileageSupplements: [0, 120, 340],
  },
];

export const DEFAULT_VEHICLE_INDEX = 0;