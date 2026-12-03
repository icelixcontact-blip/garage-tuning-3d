export type CameraZone = "paint" | "wheels" | "diffuser" | "exhaust";
export type ShowcaseStep = 0 | 1 | 2;

export interface PartOption {
  id: string;
  style: string;
  material: string;
  finish: string;
  size: string;
  price: number;
  colorHex: string;
  compatibleModels: string[];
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

export const SHOWCASE_STEPS: {
  step: ShowcaseStep;
  shortLabel: string;
  hudTitle: string;
  hudSub: string;
  cumulativeBudget: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}[] = [
  {
    step: 0,
    shortLabel: "01 • Jantes & Roues",
    hudTitle: "JANTES • FINITION & STYLE",
    hudSub: "Alliage forgé 19\" • Simulation de teinte en direct (+ 1 450 €)",
    cumulativeBudget: 1450,
    cameraPos: [2.45, 0.68, 2.15],
    cameraTarget: [0.75, 0.36, 1.15],
  },
  {
    step: 1,
    shortLabel: "02 • Portière",
    hudTitle: "PORTIÈRE & HABITACLE",
    hudSub: "Ouverture temps réel • Finition Carbone & Alcantara (+ 2 300 €)",
    cumulativeBudget: 2300,
    cameraPos: [2.75, 1.12, 0.55],
    cameraTarget: [0.25, 0.58, 0.05],
  },
  {
    step: 2,
    shortLabel: "03 • Échappement",
    hudTitle: "ÉCHAPPEMENT • COMPATIBILITÉ MODÈLE",
    hudSub: "Quad sorties sport • Chiffrage instantané (+ 3 450 €)",
    cumulativeBudget: 3450,
    cameraPos: [-1.45, 0.58, -3.35],
    cameraTarget: [0, 0.3, -1.95],
  },
];

export const CAMERA_PRESETS: Record<
  CameraZone,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  paint: {
    label: "Peinture",
    position: [4.1, 1.45, 4.25],
    target: [0, 0.48, 0],
  },
  wheels: {
    label: "Jantes",
    position: [2.35, 0.62, 1.9],
    target: [0.82, 0.35, 1.25],
  },
  diffuser: {
    label: "Aéro Carbone",
    position: [0.35, 0.8, -3.55],
    target: [0, 0.35, -1.85],
  },
  exhaust: {
    label: "Échappement",
    position: [-1.35, 0.54, -3.25],
    target: [-0.25, 0.28, -1.95],
  },
};

export const CARS: CarModelConfig[] = [
  {
    slug: "m4-comp",
    name: "Coupé M4 GT",
    subtitle: "L6 Biturbo • Pack Carbone",
    modelPath: "/models/m4-hero.glb",
    hasWing: true,
    bodyScale: [1, 1, 1],
  },
  {
    slug: "coupe-gt",
    name: "Coupé GT-R",
    subtitle: "V6 Biturbo • AWD",
    modelPath: "/models/m4-hero.glb",
    hasWing: true,
    bodyScale: [1.02, 0.98, 1.01],
  },
  {
    slug: "rs-track",
    name: "RS Track",
    subtitle: "Flat-6 • Châssis Piste",
    modelPath: "/models/m4-hero.glb",
    hasWing: true,
    bodyScale: [0.97, 0.96, 0.98],
  },
];

const ALL_CARS = ["m4-comp", "coupe-gt", "rs-track"];

export const CATALOG: Record<CameraZone, PartOption[]> = {
  paint: [
    {
      id: "paint-chalk",
      style: "Blanc Craie",
      material: "Vernis brillant",
      finish: "Blanc Craie • Toit Carbone",
      size: "Complet",
      price: 0,
      colorHex: "#F4F4F5",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Blanc Craie Gloss", brand: "3M", ref: "2080-G10", buyUrl: "https://example.com/3m-chalk" },
    },
    {
      id: "paint-nardo",
      style: "Piste Nardo",
      material: "Film coulé",
      finish: "Gris Nardo • Toit Carbone",
      size: "Complet",
      price: 850,
      colorHex: "#6B7280",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Gris Nardo Satin", brand: "Inozetek", ref: "MSG014", buyUrl: "https://example.com/inozetek-nardo" },
    },
    {
      id: "paint-obsidian",
      style: "Noir Carbone",
      material: "Film polymère",
      finish: "Noir profond",
      size: "Complet",
      price: 690,
      colorHex: "#141418",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Noir Obsidienne", brand: "3M", ref: "2080-G12", buyUrl: "https://example.com/3m-noir" },
    },
    {
      id: "paint-ice-blue",
      style: "Bleu Électrique",
      material: "Film métallisé",
      finish: "Bleu glacé",
      size: "Complet",
      price: 920,
      colorHex: "#0EA5E9",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Covering Bleu Glace Métal", brand: "Avery Dennison", ref: "SW900-632", buyUrl: "https://example.com/avery-blue" },
    },
  ],
  wheels: [
    {
      id: "wheel-forged-dark",
      style: "Multi-branches",
      material: "Forgé",
      finish: "Noir satiné",
      size: "19 pouces",
      price: 1450,
      colorHex: "#18181B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Jantes Forgées Concaves 19\"", brand: "Japan Racing", ref: "JR37-19X10", buyUrl: "https://example.com/jr37" },
    },
    {
      id: "wheel-stock",
      style: "5 branches",
      material: "Alliage",
      finish: "Anthracite usine",
      size: "19 pouces",
      price: 0,
      colorHex: "#52525B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Set Jantes Origine 19\"", brand: "OEM", ref: "OEM-19", buyUrl: "https://example.com/oem" },
    },
    {
      id: "wheel-bronze",
      style: "Y-Spoke Piste",
      material: "Forgé",
      finish: "Bronze satiné",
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
      finish: "Aluminium brossé",
      size: "20 pouces",
      price: 2290,
      colorHex: "#E4E4E7",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Jantes FlowForm 20\"", brand: "HRE", ref: "FF10-20", buyUrl: "https://example.com/hre-ff10" },
    },
  ],
  diffuser: [
    {
      id: "diff-carbon",
      style: "Pack Aéro GT",
      material: "Carbone",
      finish: "Tressé verni",
      size: "Lame + Aileron + 5 ailettes",
      price: 2100,
      colorHex: "#09090B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Kit Aéro Carbone Complet", brand: "Eventuri / Carbon", ref: "CRB-DF-99", buyUrl: "https://example.com/carbon-diff" },
    },
    {
      id: "diff-abs",
      style: "Lame Sport",
      material: "ABS renforcé",
      finish: "Noir brillant",
      size: "3 ailettes",
      price: 390,
      colorHex: "#18181B",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Diffuseur Lame Aéro", brand: "Maxton Design", ref: "MX-DIF-02", buyUrl: "https://example.com/maxton-diff" },
    },
    {
      id: "diff-stock",
      style: "Origine",
      material: "ABS",
      finish: "Noir satiné",
      size: "Standard",
      price: 0,
      colorHex: "#27272A",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Diffuseur Arrière Origine", brand: "OEM", ref: "OEM-DIFF", buyUrl: "https://example.com/oem-diff" },
    },
  ],
  exhaust: [
    {
      id: "exh-led-blue",
      style: "Quad + Halo LED",
      material: "Titane & LED",
      finish: "Bleu Électrique sous châssis",
      size: "100 mm • Halo actif",
      price: 290,
      colorHex: "#0EA5E9",
      compatibleModels: ALL_CARS,
      proDetails: { exactName: "Kit Halo Châssis LED IP68 + Sorties", brand: "Osram / Custom", ref: "LED-UND-04", buyUrl: "https://example.com/underglow" },
    },
    {
      id: "exh-inox",
      style: "Quad sport",
      material: "Inox",
      finish: "Acier brossé",
      size: "100 mm • Valves",
      price: 1150,
      colorHex: "#E4E4E7",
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
  paint: "paint-chalk",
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