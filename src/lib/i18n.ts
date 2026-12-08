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
    landing: {
      navDemoCta: string;
      heroTitle: string;
      heroSubtitle: string;
      heroCta: string;
      stepsTitle: string;
      steps: [string, string, string];
      ctaCreateShowroom: string;
      footerCopyright: string;
      rgpd: string;
      cgu: string;
      close: string;
      rgpdTitle: string;
      rgpdParagraphs: string[];
      cguTitle: string;
      cguParagraphs: string[];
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
    landing: {
      navDemoCta: "Tester la démo",
      heroTitle: "Transformez votre flotte en showroom 3D interactif.",
      heroSubtitle:
        "Vos clients choisissent leur véhicule, le configurent en 3D et réservent directement sur WhatsApp.",
      heroCta: "Tester le showroom",
      stepsTitle: "Prêt pour votre agence en 3 étapes",
      steps: [
        "Vous nous envoyez la liste de vos véhicules.",
        "On intègre votre showroom 3D à vos couleurs.",
        "Vous recevez les demandes de réservation directement sur WhatsApp.",
      ],
      ctaCreateShowroom: "Créer mon showroom",
      footerCopyright: "© FleetStudio",
      rgpd: "RGPD",
      cgu: "CGU",
      close: "Fermer",
      rgpdTitle: "Politique de confidentialité (RGPD)",
      rgpdParagraphs: [
        "FleetStudio collecte uniquement les données strictement nécessaires au traitement de vos demandes de contact et de démonstration.",
        "Aucune donnée personnelle n'est vendue ou transmise à des tiers à des fins commerciales. Les échanges initiés via WhatsApp sont soumis à la politique de confidentialité de WhatsApp.",
        "Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez d'un droit d'accès, de rectification et de suppression de vos données sur simple demande.",
      ],
      cguTitle: "Conditions Générales d'Utilisation (CGU)",
      cguParagraphs: [
        "Le présent site présente une démonstration interactive du service FleetStudio destiné aux agences de location de véhicules.",
        "Les modèles 3D, tarifs et configurations affichés dans le showroom de démonstration sont fournis à titre illustratif et ne constituent pas une offre contractuelle de location.",
        "Toute reproduction ou utilisation commerciale non autorisée des éléments visuels et techniques du site est interdite.",
      ],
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
    landing: {
      navDemoCta: "Try the demo",
      heroTitle: "Turn your fleet into an interactive 3D showroom.",
      heroSubtitle:
        "Your clients pick their vehicle, configure it in 3D, and book directly on WhatsApp.",
      heroCta: "Try the showroom",
      stepsTitle: "Ready for your agency in 3 steps",
      steps: [
        "Send us your list of vehicles.",
        "We set up your 3D showroom in your brand colors.",
        "Receive booking requests directly on WhatsApp.",
      ],
      ctaCreateShowroom: "Create my showroom",
      footerCopyright: "© FleetStudio",
      rgpd: "Privacy",
      cgu: "Terms",
      close: "Close",
      rgpdTitle: "Privacy Policy (GDPR)",
      rgpdParagraphs: [
        "FleetStudio only processes information strictly necessary to respond to your contact and demo requests.",
        "No personal data is sold or shared with third parties for marketing purposes. Conversations initiated on WhatsApp are governed by WhatsApp's privacy policy.",
        "Under GDPR, you may request access, correction, or deletion of your personal data at any time.",
      ],
      cguTitle: "Terms of Use",
      cguParagraphs: [
        "This website presents an interactive demonstration of FleetStudio for car rental agencies.",
        "The 3D vehicles, rates, and configurations displayed in the demo showroom are for demonstration purposes only and do not constitute a binding rental offer.",
        "Any unauthorized reproduction or commercial use of the site's visual or technical assets is prohibited.",
      ],
    },
  },
};