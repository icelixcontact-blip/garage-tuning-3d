import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Règles de confidentialité & RGPD — FleetStudio",
  description:
    "Politique de confidentialité et protection des données personnelles (RGPD) du service FleetStudio.",
};

const cardCls = "rounded-[8px] border border-[#262626] bg-[#121212] p-6 sm:p-7";
const h2Cls = "text-[17px] font-medium tracking-[-0.01em] text-[#F5F5F5]";
const pCls = "mt-3 text-[14px] leading-[1.75] text-[#A3A3A3]";

export default function ConfidentialitePage() {
  return (
    <LegalPageShell
      badge="Confidentialité & RGPD"
      title="Règles de confidentialité"
      updatedAt="12 décembre 2026"
      otherHref="/cgu"
      otherLabel="Conditions Générales d'Utilisation"
    >
      <section className={cardCls}>
        <h2 className={h2Cls}>1. Responsable du traitement</h2>
        <p className={pCls}>
          La présente politique de confidentialité décrit la manière dont{" "}
          <strong className="font-medium text-[#F5F5F5]">FleetStudio</strong> collecte, utilise et
          protège vos données personnelles dans le cadre de la fourniture de son service de
          showroom 3D interactif pour agences de location automobile.
        </p>
        <p className={pCls}>
          Pour toute question relative à vos données personnelles ou pour exercer vos droits, vous
          pouvez contacter le responsable du traitement à l&apos;adresse suivante :{" "}
          <a
            href="mailto:icelix.contact@gmail.com"
            className="text-[#F5F5F5] underline underline-offset-4 hover:text-[#D4D4D8]"
          >
            icelix.contact@gmail.com
          </a>
          .
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>2. Données personnelles collectées</h2>
        <p className={pCls}>
          Dans le cadre de la création et de la gestion de votre espace FleetStudio, nous
          collectons uniquement les données strictement nécessaires au fonctionnement du service :
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-[1.7] text-[#A3A3A3]">
          <li>
            <strong className="font-medium text-[#F5F5F5]">Données de compte :</strong> adresse
            e-mail et nom/prénom, collectés lors d&apos;une inscription classique ou via
            l&apos;authentification{" "}
            <strong className="font-medium text-[#F5F5F5]">Google OAuth</strong> gérée par{" "}
            <strong className="font-medium text-[#F5F5F5]">Supabase</strong>.
          </li>
          <li>
            <strong className="font-medium text-[#F5F5F5]">Données d&apos;agence :</strong> nom de
            l&apos;agence, numéro WhatsApp professionnel destiné à la réception des demandes de
            réservation et logo de l&apos;agence affiché sur le showroom public.
          </li>
          <li>
            <strong className="font-medium text-[#F5F5F5]">Données de facturation :</strong> les
            paiements et abonnements sont traités de manière sécurisée par{" "}
            <strong className="font-medium text-[#F5F5F5]">Stripe</strong>. FleetStudio ne stocke
            jamais vos numéros de carte bancaire sur ses serveurs.
          </li>
        </ul>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>3. Finalités et absence de revente des données</h2>
        <p className={pCls}>
          Vos données sont utilisées exclusivement pour authentifier votre compte, configurer et
          héberger votre showroom 3D, assurer la redirection WhatsApp vers votre agence et gérer
          votre abonnement.
        </p>
        <p className={pCls}>
          <strong className="font-medium text-[#F5F5F5]">
            FleetStudio ne vend, ne loue et ne cède jamais vos données personnelles à des tiers
          </strong>{" "}
          à des fins commerciales ou publicitaires. Les seuls sous-traitants techniques ayant
          accès aux données strictement nécessaires à leur mission sont Supabase (authentification
          et base de données), Stripe (paiement) et notre hébergeur applicatif.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>4. Durée de conservation</h2>
        <p className={pCls}>
          Les données liées à votre compte et à votre agence sont conservées pendant toute la
          durée d&apos;utilisation active de votre compte FleetStudio. En cas de suppression de
          votre compte ou d&apos;inactivité prolongée, vos données sont supprimées ou anonymisées
          dans un délai maximum de 30 jours suivant la demande, sous réserve des obligations
          légales de conservation applicables aux pièces comptables et de facturation (jusqu&apos;à
          10 ans conformément au droit applicable).
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>5. Vos droits RGPD</h2>
        <p className={pCls}>
          Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez des
          droits suivants sur vos données personnelles :
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-[1.7] text-[#A3A3A3]">
          <li>
            <strong className="font-medium text-[#F5F5F5]">Droit d&apos;accès :</strong> obtenir
            la confirmation que vos données sont traitées et en recevoir une copie.
          </li>
          <li>
            <strong className="font-medium text-[#F5F5F5]">Droit de rectification :</strong>{" "}
            corriger ou mettre à jour des informations inexactes ou incomplètes.
          </li>
          <li>
            <strong className="font-medium text-[#F5F5F5]">Droit de suppression :</strong> demander
            l&apos;effacement de votre compte et de l&apos;ensemble des données associées.
          </li>
          <li>
            <strong className="font-medium text-[#F5F5F5]">
              Droit d&apos;opposition et à la portabilité :
            </strong>{" "}
            vous opposer à certains traitements ou recevoir vos données dans un format structuré.
          </li>
        </ul>
        <p className={pCls}>
          Pour exercer l&apos;un de ces droits, écrivez-nous à{" "}
          <a
            href="mailto:icelix.contact@gmail.com"
            className="text-[#F5F5F5] underline underline-offset-4 hover:text-[#D4D4D8]"
          >
            icelix.contact@gmail.com
          </a>
          . Vous disposez également du droit d&apos;introduire une réclamation auprès de l&apos;autorité
          de contrôle compétente (CNIL en France).
        </p>
      </section>
    </LegalPageShell>
  );
}