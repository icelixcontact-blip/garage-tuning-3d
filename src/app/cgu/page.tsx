import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Conditions Générales d'Utilisation — FleetStudio",
  description:
    "Conditions Générales d'Utilisation (CGU) de la plateforme FleetStudio : showroom 3D interactif et redirection WhatsApp.",
};

const cardCls = "rounded-[8px] border border-[#262626] bg-[#121212] p-6 sm:p-7";
const h2Cls = "text-[17px] font-medium tracking-[-0.01em] text-[#F5F5F5]";
const pCls = "mt-3 text-[14px] leading-[1.75] text-[#A3A3A3]";

export default function CguPage() {
  return (
    <LegalPageShell
      badge="Conditions d'utilisation"
      title="Conditions Générales d'Utilisation"
      updatedAt="12 décembre 2026"
      otherHref="/confidentialite"
      otherLabel="Règles de confidentialité & RGPD"
    >
      <section className={cardCls}>
        <h2 className={h2Cls}>1. Objet et accès au service FleetStudio</h2>
        <p className={pCls}>
          Les présentes Conditions Générales d&apos;Utilisation (ci-après « CGU ») régissent
          l&apos;accès et l&apos;utilisation de la plateforme{" "}
          <strong className="font-medium text-[#F5F5F5]">FleetStudio</strong>, éditée et
          exploitée sous le contact{" "}
          <a
            href="mailto:icelix.contact@gmail.com"
            className="text-[#F5F5F5] underline underline-offset-4 hover:text-[#D4D4D8]"
          >
            icelix.contact@gmail.com
          </a>
          .
        </p>
        <p className={pCls}>
          FleetStudio permet aux agences de location automobile de présenter leur flotte dans un
          showroom 3D interactif personnalisé et de rediriger leurs clients finaux vers leur numéro
          WhatsApp professionnel afin de finaliser leurs demandes de réservation.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>2. Gestion de compte</h2>
        <p className={pCls}>
          L&apos;accès aux fonctionnalités de gestion d&apos;agence nécessite la création d&apos;un
          compte via e-mail ou via Google OAuth (Supabase). L&apos;utilisateur s&apos;engage à
          fournir des informations exactes (nom d&apos;agence, numéro WhatsApp, logo) et à préserver
          la confidentialité de ses identifiants.
        </p>
        <p className={pCls}>
          Vous êtes responsable de toute activité effectuée depuis votre compte et des contenus
          (tarifs, descriptions, logos, coordonnées WhatsApp) publiés sur votre showroom public.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>3. Abonnement, paiement et résiliation</h2>
        <p className={pCls}>
          L&apos;activation complète du showroom public et de ses options professionnelles peut
          être soumise à un abonnement payant facturé via{" "}
          <strong className="font-medium text-[#F5F5F5]">Stripe</strong> selon les tarifs en
          vigueur affichés lors de la souscription.
        </p>
        <p className={pCls}>
          Sauf mention contraire, les abonnements sont renouvelés automatiquement selon la
          périodicité choisie et peuvent être résiliés à tout moment avant la date de renouvellement
          suivante. Toute période entamée reste due et la résiliation prend effet à l&apos;issue de
          la période de facturation en cours.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>4. Propriété intellectuelle</h2>
        <p className={pCls}>
          L&apos;ensemble des éléments composant FleetStudio (interface, code source, moteur de
          rendu 3D, modèles, visuels, marques et textes) demeure la propriété exclusive de
          FleetStudio et de ses concédants. Toute reproduction, extraction ou réutilisation non
          autorisée est interdite.
        </p>
        <p className={pCls}>
          Les agences conservent l&apos;entière propriété de leurs logos, noms commerciaux et
          informations véhicules qu&apos;elles publient sur leur showroom, et accordent à
          FleetStudio une licence technique limitée à l&apos;affichage de ces éléments sur la
          plateforme.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>5. Limites de responsabilité</h2>
        <p className={pCls}>
          FleetStudio met tout en œuvre pour assurer la disponibilité et la sécurité du service,
          sans toutefois garantir une accessibilité ininterrompue. FleetStudio agit exclusivement en
          qualité d&apos;outil technique de présentation 3D et de mise en relation via WhatsApp :
          l&apos;éditeur n&apos;est pas partie aux contrats de location conclus entre les agences et
          leurs clients et ne saurait être tenu responsable des litiges commerciaux, disponibilités
          de véhicules ou échanges intervenant sur WhatsApp.
        </p>
      </section>

      <section className={cardCls}>
        <h2 className={h2Cls}>6. Contact et droit applicable</h2>
        <p className={pCls}>
          Pour toute question relative aux présentes CGU, à votre abonnement ou à l&apos;utilisation
          de FleetStudio, vous pouvez nous contacter par e-mail à{" "}
          <a
            href="mailto:icelix.contact@gmail.com"
            className="text-[#F5F5F5] underline underline-offset-4 hover:text-[#D4D4D8]"
          >
            icelix.contact@gmail.com
          </a>
          . Les présentes CGU sont régies par le droit français.
        </p>
      </section>
    </LegalPageShell>
  );
}