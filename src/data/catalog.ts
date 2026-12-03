export type CameraZone = "paint" | "wheels" | "diffuser" | "exhaust";

export interface PartOption {
  id: string;
  /** Critères visuels & techniques uniquement (visibles avant paiement) */
  style: string;
  material: string;
  finish: string;
  size: string;
  price: number;
  colorHex: string;
  compatibleModels: string[];
  /** Débloqué uniquement après paiement (is_pro === true) */
  proDetails: {
    exactName: string;
    brand: string;
    ref: string;
    buyUrl: string;
  };
}

export interface CarModelConfig {
  slug: string;
  name: string;
  subtitle: string;
  modelPath: string;
  hasWing: boolean;
  bodyScale: [number, number, number];
}

export const CAMERA_PRESETS: Record<
  CameraZone,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  paint: {
    label: "Peinture",
    position: [4.3, 1.55, 4.4],
    target: [0, 0.52, 0],
  },
  wheels: {
    label: "Jantes",
    position: [2.55, 0.68, 1.75],
    target: [0.88, 0.34, 1.28],
  },
  diffuser: {
    label: "Diffuseur",
    position: [0.35, 0.8, -3.55],
    target: [0, 0.32, -1.85],
  },
  exhaust: {
    label: "Échappement",
    position: [-0.9, 0.48, -3.05],
    target: [-0.42, 0.25, -1.95],
  },
};

export const CARS: CarModelConfig[] = [
  {
    slug: "coupe-gt",
    name: "Coupé GT-R",
    subtitle: "V6 Biturbo • AWD",
    modelPath: "/models/coupe-gt.glb",
    hasWing: true,
    bodyScale: [1, 1, 1],
  },
  {
    slug: "rs-track",
    name: "RS Track",
    subtitle: "Flat-6 • Piste",
    modelPath: "/models/rs-track.glb",
    hasWing: true,
    bodyScale: [0.97, 0.96, 0.98],
  },
  {
    slug: "m4-comp",
    name: "M4 Comp",
    subtitle: "L6 Biturbo • Prop.",
    modelPath: "/models/m4-comp.glb",
    hasWing: false,
    bodyScale: [0.98, 1.03, 1.03],
  },
];

const ALL_CARS = ["coupe-gt", "rs-track", "m4-comp"];

export const CATALOG: Record<CameraZone, PartOption[]> = {
  paint: [
    {
      id: "paint-obsidian",
      style: "Origine",
      material: "Film polymère",
      finish: "Noir brillant",
      size: "Complet",
      price: 0,
      colorHex: "#141418",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Noir Obsidienne", brand: "3M", ref: "2080-G12", buyUrl: "https://example.com/3m-noir" },
    },
    {
      id: "paint-crimson",
      style: "Sport",
      material: "Film coulé",
      finish: "Rouge brillant",
      size: "Complet",
      price: 690,
      colorHex: "#DC2626",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Rouge Corsa", brand: "Avery Dennison", ref: "SW900-433-O", buyUrl: "https://example.com/avery-rouge" },
    },
    {
      id: "paint-nardo",
      style: "Piste",
      material: "Film coulé",
      finish: "Anthracite satin",
      size: "Complet",
      price: 850,
      colorHex: "#6B7280",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Gris Nardo Satin", brand: "Inozetek", ref: "MSG014", buyUrl: "https://example.com/inozetek-nardo" },
    },
    {
      id: "paint-emerald",
      style: "GT",
      material: "Film métallisé",
      finish: "Vert profond",
      size: "Complet",
      price: 920,
      colorHex: "#15803D",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Vert Piste", brand: "3M", ref: "2080-GP258", buyUrl: "https://example.com/3m-vert" },
    },
  ],
  wheels: [
    {
      id: "wheel-stock",
      style: "5 branches",
      material: "Alliage",
      finish: "Gris usine",
      size: "19 pouces",
      price: 0,
      colorHex: "#52525B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Set Jantes Origine 19\"", brand: "OEM", ref: "OEM-19", buyUrl: "https://example.com/oem" },
    },
    {
      id: "wheel-forged-dark",
      style: "Multi-branches",
      material: "Forgé",
      finish: "Anthracite",
      size: "20 pouces",
      price: 1490,
      colorHex: "#27272A",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Jantes Forgées Concaves 20\"", brand: "Japan Racing", ref: "JR37-20X10", buyUrl: "https://example.com/jr37" },
    },
    {
      id: "wheel-bronze",
      style: "Y-Spoke Sport",
      material: "Forgé",
      finish: "Bronze mat",
      size: "20 pouces",
      price: 1890,
      colorHex: "#B45309",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Jantes Monoblock Y-Spoke", brand: "BBS", ref: "CI-R-20", buyUrl: "https://example.com/bbs-cir" },
    },
    {
      id: "wheel-silver",
      style: "Multi-branches",
      material: "Forgé léger",
      finish: "Argent brossé",
      size: "21 pouces",
      price: 2290,
      colorHex: "#E4E4E7",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Jantes FlowForm 21\"", brand: "HRE", ref: "FF10-21", buyUrl: "https://example.com/hre-ff10" },
    },
  ],
  diffuser: [
    {
      id: "diff-stock",
      style: "Origine",
      material: "ABS",
      finish: "Noir mat",
      size: "Standard",
      price: 0,
      colorHex: "#18181B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Diffuseur Arrière Origine", brand: "OEM", ref: "OEM-DIFF", buyUrl: "https://example.com/oem-diff" },
    },
    {
      id: "diff-abs",
      style: "Lame Sport",
      material: "ABS renforcé",
      finish: "Noir brillant",
      size: "3 ailettes",
      price: 390,
      colorHex: "#27272A",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Diffuseur Lame Aéro", brand: "Maxton Design", ref: "MX-DIF-02", buyUrl: "https://example.com/maxton-diff" },
    },
    {
      id: "diff-carbon",
      style: "Aéro Piste",
      material: "Carbone",
      finish: "Tressé brillant",
      size: "5 ailettes",
      price: 890,
      colorHex: "#09090B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Diffuseur Carbone Pré-preg", brand: "Eventuri / Carbon", ref: "CRB-DF-99", buyUrl: "https://example.com/carbon-diff" },
    },
  ],
  exhaust: [
    {
      id: "exh-stock",
      style: "Double sortie",
      material: "Acier",
      finish: "Chromé",
      size: "90 mm",
      price: 0,
      colorHex: "#A1A1AA",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Sorties Échappement Origine", brand: "OEM", ref: "OEM-EXH", buyUrl: "https://example.com/oem-exh" },
    },
    {
      id: "exh-inox",
      style: "Quad sport",
      material: "Inox",
      finish: "Brossé",
      size: "100 mm • Valves",
      price: 1150,
      colorHex: "#F4F4F5",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Demi-ligne Inox à Valves", brand: "Milltek", ref: "SSX-442", buyUrl: "https://example.com/milltek" },
    },
    {
      id: "exh-titanium",
      style: "Quad piste",
      material: "Titane",
      finish: "Bleui",
      size: "105 mm • Valves",
      price: 2450,
      colorHex: "#38BDF8",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Ligne Titane Slip-On", brand: "Akrapovič", ref: "S-PO/TI/14", buyUrl: "https://example.com/akrapovic" },
    },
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