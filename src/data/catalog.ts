export type CameraZone = "paint" | "wheels" | "diffuser" | "exhaust";
export type ShowcaseStep = 0 | 1 | 2 | 3;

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
    shortLabel: "01 • Peinture",
    hudTitle: "PEINTURE • BLANC CRAIE / NARDO / CARBONE",
    hudSub: "Vernis haute brillance • Rendu temps réel",
    cumulativeBudget: 690,
    cameraPos: [4.2, 1.48, 4.4],
    cameraTarget: [0, 0.48, 0],
  },
  {
    step: 1,
    shortLabel: "02 • Jantes",
    hudTitle: "JANTES 19\" • STYLE FORGÉ NOIR",
    hudSub: "+ 1 450 € estimés • Compatibilité validée",
    cumulativeBudget: 1450,
    cameraPos: [-2.35, 0.62, 1.85],
    cameraTarget: [-0.88, 0.35, 1.32],
  },
  {
    step: 2,
    shortLabel: "03 • Aéro Carbone",
    hudTitle: "PACK AÉRO CARBONE • COMPATIBILITÉ VALIDÉE",
    hudSub: "+ 2 100 € estimés • Lame avant, bas de caisse & aileron GT",
    cumulativeBudget: 3550,
    cameraPos: [2.7, 0.58, 3.2],
    cameraTarget: [0, 0.36, 0.6],
  },
  {
    step: 3,
    shortLabel: "04 • Éclairage LED",
    hudTitle: "ÉCLAIRAGE CHÂSSIS LED",
    hudSub: "+ 290 € estimés • Halo sous caisse Bleu Électrique",
    cumulativeBudget: 3840,
    cameraPos: [3.6, 0.72, 3.8],
    cameraTarget: [0, 0.22, 0.2],
  },
];

export const CAMERA_PRESETS: Record<
  CameraZone,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  paint: {
    label: "Peinture",
    position: [4.2, 1.5, 4.35],
    target: [0, 0.5, 0],
  },
  wheels: {
    label: "Jantes",
    position: [-2.45, 0.65, 1.8],
    target: [-0.88, 0.35, 1.32],
  },
  diffuser: {
    label: "Aéro Carbone",
    position: [0.35, 0.8, -3.55],
    target: [0, 0.35, -1.85],
  },
  exhaust: {
    label: "Éclairage & Ligne",
    position: [-0.95, 0.5, -3.1],
    target: [-0.42, 0.25, -1.95],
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
    modelPath: "/models/coupe-gt.glb",
    hasWing: true,
    bodyScale: [1.02, 0.98, 1.01],
  },
  {
    slug: "rs-track",
    name: "RS Track",
    subtitle: "Flat-6 • Châssis Piste",
    modelPath: "/models/rs-track.glb",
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
      colorHex: "#3F3F46",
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
      colorHex: "#A16207",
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
      colorHex: "#D4D4D8",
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
      finish: "Noir brossé",
      size: "100 mm • Valves",
      price: 1150,
      colorHex: "#D4D4D8",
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
  exhaust: "exh-led-blue",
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