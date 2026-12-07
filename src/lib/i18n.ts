export type Locale = "fr" | "en";

export const COPY: Record<
  Locale,
  {
    chooseVehicle: string;
    configure: string;
    backToFleet: string;
    mileage: string;
    mileageOptions: [string, string, string];
    duration: string;
    durationOptions: [string, string, string];
    estimatedTotal: string;
    requestWhatsapp: string;
    sending: string;
    prevVehicle: string;
    nextVehicle: string;
    colors: {
      lapiz: string;
      black: string;
      white: string;
      dolphin: string;
      kings: string;
    };
  }
> = {
  fr: {
    chooseVehicle: "CHOISISSEZ VOTRE VOITURE",
    configure: "CONFIGURER",
    backToFleet: "Flotte",
    mileage: "Kilométrage",
    mileageOptions: ["100 km", "250 km", "Illimité"],
    duration: "Durée",
    durationOptions: ["24h", "48h", "Week-end"],
    estimatedTotal: "Estimation",
    requestWhatsapp: "Demander sur WhatsApp",
    sending: "Ouverture...",
    prevVehicle: "Véhicule précédent",
    nextVehicle: "Véhicule suivant",
    colors: {
      lapiz: "Bleu Lapiz",
      black: "Noir Intense",
      white: "Blanc Pur",
      dolphin: "Gris Dauphin",
      kings: "Rouge Kings",
    },
  },
  en: {
    chooseVehicle: "CHOOSE YOUR VEHICLE",
    configure: "CONFIGURE",
    backToFleet: "Fleet",
    mileage: "Mileage",
    mileageOptions: ["100 km", "250 km", "Unlimited"],
    duration: "Duration",
    durationOptions: ["24h", "48h", "Weekend"],
    estimatedTotal: "Estimate",
    requestWhatsapp: "Request via WhatsApp",
    sending: "Opening...",
    prevVehicle: "Previous vehicle",
    nextVehicle: "Next vehicle",
    colors: {
      lapiz: "Lapiz Blue",
      black: "Deep Black",
      white: "Pure White",
      dolphin: "Dolphin Grey",
      kings: "Kings Red",
    },
  },
};