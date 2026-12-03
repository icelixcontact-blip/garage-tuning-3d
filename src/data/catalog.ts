export type CameraZone = "paint" | "wheels" | "diffuser" | "exhaust";

export interface PartOption {
  id: string;
  label: string;
  price: number;
  colorHex?: string;
  brand?: string;
  ref?: string;
  buyUrl?: string;
}

export interface CarModelConfig {
  slug: string;
  name: string;
  subtitle: string;
  modelPath: string;
}

export const CAMERA_PRESETS: Record<
  CameraZone,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  paint: {
    label: "Peinture",
    position: [4.2, 1.75, 4.5],
    target: [0, 0.55, 0],
  },
  wheels: {
    label: "Jantes",
    position: [2.6, 0.72, 1.85],
    target: [0.85, 0.36, 1.3],
  },
  diffuser: {
    label: "Diffuseur",
    position: [0.4, 0.85, -3.7],
    target: [0, 0.35, -1.8],
  },
  exhaust: {
    label: "Échappement",
    position: [-0.95, 0.52, -3.15],
    target: [-0.45, 0.28, -1.95],
  },
};

export const CARS: CarModelConfig[] = [
  {
    slug: "coupe-gt",
    name: "Coupé GT-R",
    subtitle: "V6 Biturbo • Propulsion / AWD",
    modelPath: "/models/coupe-gt.glb",
  },
  {
    slug: "rs-track",
    name: "RS Track Edition",
    subtitle: "Flat-6 • Châssis piste",
    modelPath: "/models/rs-track.glb",
  },
];

export const CATALOG: Record<CameraZone, PartOption[]> = {
  paint: [
    { id: "paint-obsidian", label: "Noir Obsidienne", price: 0, colorHex: "#141418", brand: "3M", ref: "2080-G12", buyUrl: "https://example.com/3m-noir" },
    { id: "paint-crimson", label: "Rouge Corsa", price: 690, colorHex: "#DC2626", brand: "Avery Dennison", ref: "SW900-433-O", buyUrl: "https://example.com/avery-rouge" },
    { id: "paint-nardo", label: "Gris Nardo Satin", price: 850, colorHex: "#6B7280", brand: "Inozetek", ref: "MSG014", buyUrl: "https://example.com/inozetek-nardo" },
    { id: "paint-emerald", label: "Vert Piste", price: 920, colorHex: "#15803D", brand: "3M", ref: "2080-GP258", buyUrl: "https://example.com/3m-vert" },
  ],
  wheels: [
    { id: "wheel-stock", label: "Jantes Origine 19\"", price: 0, colorHex: "#3F3F46", brand: "OEM", ref: "OEM-19", buyUrl: "https://example.com/oem" },
    { id: "wheel-forged-dark", label: "Forgées 20\" Gunmetal", price: 1490, colorHex: "#27272A", brand: "Japan Racing", ref: "JR37-20X10", buyUrl: "https://example.com/jr37" },
    { id: "wheel-bronze", label: "Forgées 20\" Bronze", price: 1890, colorHex: "#A16207", brand: "BBS", ref: "CI-R-20", buyUrl: "https://example.com/bbs-cir" },
    { id: "wheel-silver", label: "Monoblock 21\" Argent", price: 2290, colorHex: "#D4D4D8", brand: "HRE", ref: "FF10-21", buyUrl: "https://example.com/hre-ff10" },
  ],
  diffuser: [
    { id: "diff-stock", label: "Diffuseur Origine", price: 0, colorHex: "#18181B", brand: "OEM", ref: "OEM-DIFF", buyUrl: "https://example.com/oem-diff" },
    { id: "diff-abs", label: "Diffuseur Lame Sport", price: 390, colorHex: "#27272A", brand: "Maxton Design", ref: "MX-DIF-02", buyUrl: "https://example.com/maxton-diff" },
    { id: "diff-carbon", label: "Diffuseur Carbone Ailettes", price: 890, colorHex: "#09090B", brand: "Eventuri / Carbon", ref: "CRB-DF-99", buyUrl: "https://example.com/carbon-diff" },
  ],
  exhaust: [
    { id: "exh-stock", label: "Sorties Origine", price: 0, colorHex: "#71717A", brand: "OEM", ref: "OEM-EXH", buyUrl: "https://example.com/oem-exh" },
    { id: "exh-inox", label: "Quad Sorties Inox Valve", price: 1150, colorHex: "#E4E4E7", brand: "Milltek", ref: "SSX-442", buyUrl: "https://example.com/milltek" },
    { id: "exh-titanium", label: "Ligne Titane Bleuie", price: 2450, colorHex: "#38BDF8", brand: "Akrapovič", ref: "S-PO/TI/14", buyUrl: "https://example.com/akrapovic" },
  ],
};

export type BuildSelection = Record<CameraZone, string>;

export const DEFAULT_SELECTION: BuildSelection = {
  paint: "paint-crimson",
  wheels: "wheel-forged-dark",
  diffuser: "diff-carbon",
  exhaust: "exh-inox",
};

export function getSelectedParts(selection: BuildSelection) {
  return (Object.keys(CATALOG) as CameraZone[]).map((zone) => {
    const options = CATALOG[zone];
    const part = options.find((p) => p.id === selection[zone]) ?? options[0];
    return { zone, ...part };
  });
}

export function formatEuro(amount: number): string {
  return `${amount.toLocaleString("fr-FR")} €`;
}
