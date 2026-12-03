'use client';

import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cocherMontre, masquerDemarrage } from '@/lib/app/actionsBienvenue';
import type { EtatNolio } from '@/lib/app/tableauDuPlan';
import { Carte, EcrisNous, Surtitre } from './Ui';

// « Pour bien démarrer » (décision coach du 21/10/2026 : « expliquer à l'athlète le cheminement à mettre en place pour
// avoir l'app + Nolio ») : en haut de l'accueil, ce qui fait quoi, puis les étapes et leur état, cochées d'elles-mêmes
// quand le site le sait (l'équipe CTS rejointe, l'accord de lecture donné, le profil de coureur d'un coaché rempli,
// décision coach du 23/10/2026, l'app installée sur cet appareil). Une
// version acheteur, une version coaché. Une fois tout en place, elle se masque sur cet appareil (un cookie), comme
// d'un appui sur « Masquer ».
const APP_STORE = 'https://apps.apple.com/app/nolio/id1615773607';
const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=dupont.nolio';
// L'aide de Nolio, marque par marque (Garmin, Coros, Suunto, Polar, Apple Watch…).
const MONTRE = 'https://help.nolio.io/fr/collections/19748649-connecter-un-appareil-ou-une-application';

// cocher : l'étape se coche (et se décoche) d'un appui sur son rond.
type Etape = { fait: boolean; titre: string; texte?: React.ReactNode; cocher?: () => void; libelle?: string };

// seanceFaite : une séance faite remontée de Nolio (avec son accord de lecture) ; elle coche l'appli Nolio et la montre
// (décision coach du 23/10/2026).
// inviteLe : une préparation qui commence plus tard, invitée dans Nolio le lundi de la semaine qui précède son départ
// (décision coach du 04/11/2026 au soir, lib/app/invitation.ts), en « lundi 7 décembre » déjà écrit ; confirmer : ce
// jour-là, l'app lui demandera si sa charge a changé (un achat fait plus de 3 semaines avant).
// demonstration : la démonstration (lib/app/demonstration.ts) ne retient rien sur l'appareil, ni masquée d'un appui, ni
// d'elle-même (?demarrage=masque la montre masquée).
// planId (C12, audits du 05/11/2026) : masquée pour ce plan seulement, plus pour tous les plans suivants de l'appareil.
// adapte : sa préparation s'écrit chaque semaine (la ligne « Ta préparation s'adapte chaque semaine », textes validés par
// le coach le 08/11/2026, dans les deux versions) ; faux à la main ou sans objectif, où rien ne s'écrit le dimanche.
// montre (décision coach du 07/11/2026) : l'acheteur a coché lui-même « Installe l'appli Nolio et relie ta montre », d'un
// appui sur son rond, retenu sur cet appareil pour ce plan (un cookie, lib/app/actionsBienvenue.ts, cocherMontre) ; la
// coche automatique, à la première séance faite remontée, reste. « Rejoins l'équipe CTS » ne se coche pas à la main.
export default function PourBienDemarrer({ acheteur, nolio, accord, questionnaire, installer, profil = true, lienProfil = '', seanceFaite = false, montre = false, inviteLe = null, confirmer = false, demonstration = false, planId, adapte = true, pointDuDimanche = false }: {
  acheteur: boolean; nolio: EtatNolio; accord: boolean; questionnaire: boolean; installer: string; profil?: boolean; lienProfil?: string;
  seanceFaite?: boolean; montre?: boolean; inviteLe?: string | null; confirmer?: boolean; demonstration?: boolean; planId: string; adapte?: boolean;
  // Vrai sous le moteur 9.0 : le questionnaire de la semaine s'appelle « Ton point du dimanche » (choisi côté serveur).
  pointDuDimanche?: boolean;
}) {
  const [masquee, setMasquee] = useState(false);
  const [montreCochee, setMontreCochee] = useState(montre);
  const relie = seanceFaite || montreCochee;
  // AT2 (décision coach du 04/11/2026) : la liste se masque d'elle-même une fois ses étapes faites, l'app installée ou
  // non (avant, sur un ordinateur, elle restait jusqu'au jour J) ; l'installation reste proposée dans Compte. Un
  // acheteur : dans l'équipe et sa montre reliée (B-PL-46), ou cochée de sa main (07/11/2026) ; un coaché : son profil
  // rempli et son accord donné.
  const enPlace = acheteur ? nolio === 'actif' && relie : accord && profil;
  useEffect(() => {
    if (enPlace && !demonstration) masquerDemarrage(planId).catch(() => {});
  }, [enPlace, demonstration, planId]);
  if (masquee || enPlace) return null;

  // C1 (audits du 05/11/2026, A-16) : trois lignes empilées de 44 px, avec une flèche (avant, trois liens de 16 px collés
  // sur une ligne).
  const lienExterne = (href: string, texte: string) => (
    <a key={href} href={href} target="_blank" rel="noopener"
      className="flex items-center justify-between min-h-11 border-t border-sauge first:border-t-0 font-bold text-vert">
      <span>{texte}</span><span aria-hidden>›</span>
    </a>
  );
  // Q6-a (décision coach du 05/11/2026 au soir, « A ») : plus d'étape toujours cochée (« Ta préparation est prête », « Ton
  // espace CTS est ouvert ») : seulement celles qui peuvent rester à faire.
  const etapes: Etape[] = acheteur ? [
    nolio === 'actif'
      ? { fait: true, titre: 'Tu es dans l’équipe CTS sur Nolio' }
      : { fait: false, titre: 'Rejoins l’équipe CTS dans Nolio', texte: nolio === 'refuse'
        // Q5 : Validé par le coach le 05/11/2026 (1A).
        ? <>Ton invitation n’a pas abouti : écris-nous, nous t’en renvoyons une.<span className="block"><EcrisNous /></span></>
        // C12 : « t'écrira », au futur, comme l'écran de bienvenue, tant que l'invitation n'est pas partie.
        : `${nolio === 'a_inviter' ? 'Nolio t’écrira' : 'Nolio t’écrit'}${inviteLe && nolio === 'a_inviter' ? ` le ${inviteLe}, une semaine avant ta première semaine,` : ''} à l’adresse de ton achat (ou de ton compte Nolio) : accepte l’invitation, ou connecte-toi avec les `
          + 'identifiants reçus. Regarde aussi dans tes indésirables.'
          + (confirmer && nolio === 'a_inviter' ? ' Ce jour-là, ton app te demande aussi si ce que tu cours a changé depuis ton achat.' : '') },
    {
      ...(relie
        ? { fait: true, titre: 'L’appli Nolio et ta montre sont reliées' }
        : { fait: false, titre: 'Installe l’appli Nolio et relie ta montre', texte: (
          <span className="block mt-1">{lienExterne(APP_STORE, 'App Store')}{lienExterne(GOOGLE_PLAY, 'Google Play')}{lienExterne(MONTRE, 'Relier ta montre')}</span>
        ) }),
      // Cochée d'un appui, tant qu'aucune séance faite ne l'a cochée d'elle-même ; en démonstration, rien n'est retenu.
      ...(seanceFaite ? {} : {
        libelle: 'Installe l’appli Nolio et relie ta montre',
        cocher: () => {
          const cochee = !montreCochee;
          setMontreCochee(cochee);
          if (!demonstration) cocherMontre(planId, cochee).catch(() => {});
        },
      }),
    },
  ] : [
    profil
      ? { fait: true, titre: 'Ton profil de coureur est rempli' }
      // Revue de l'accueil du 03/12/2026 (avant : « Ton terrain et ta semaine habituelle : un mémo pour ton coach, pas un
      // engagement. Tu peux le modifier quand tu veux. ») : depuis l'étape 7, le coaché y remplit ce que le moteur attend.
      : { fait: false, titre: 'Remplis ton profil de coureur', texte: (
        <>Ton terrain, ta semaine habituelle et tes deux critères : ta préparation part de là. Tu peux les modifier quand tu veux.{' '}
          <Link href={lienProfil} className="font-bold text-vert whitespace-nowrap">Le remplir ›</Link></>
      ) },
    accord
      ? { fait: true, titre: 'Tu m’as donné ton accord pour suivre tes séances dans Nolio' }
      : { fait: false, titre: 'Donne ton accord à ton coach',
        texte: 'Réponds « oui » à son message dans Nolio : tes séances faites, ton RPE et ton Hooper remontent alors dans l’app.' },
  ];

  const rond = (fait: boolean) => (
    <span aria-hidden className={fait
      ? 'w-[18px] h-[18px] rounded-full bg-vert flex items-center justify-center'
      : 'block w-[18px] h-[18px] rounded-full border-2 border-indigo/25'}>
      {fait && (
        <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17 19 7" /></svg>
      )}
    </span>
  );

  return (
    <Carte className="space-y-3">
      <Surtitre>Pour bien démarrer</Surtitre>
      <p className="text-t-detail text-gris leading-relaxed">
        <strong className="text-indigo">Nolio</strong> : tes séances, au jour le jour, jusqu’à ta montre.{' '}
        <strong className="text-indigo">L’app CTS</strong> : ta course, ta préparation, tes données et tes fiches.
      </p>
      {/* Validé par le coach le 08/11/2026. Retiré pour le coaché (revue du 03/12/2026) : le point du dimanche est déjà dit
          plus bas dans ce bloc et dans « Une seule chose à faire ». */}
      {adapte && acheteur && (
        <p className="text-t-detail text-gris leading-relaxed">
          {motsDuQuestionnaire('sAdapte', pointDuDimanche, !acheteur)}
        </p>
      )}
      <ol>
        {etapes.map((e) => (
          <li key={e.libelle ?? e.titre} className="grid grid-cols-[22px_1fr] gap-x-2.5 py-2.5 border-t border-sauge first:border-t-0">
            {e.cocher ? (
              // Une zone d'appui de 44 px centrée sur le rond, sans déplacer la ligne.
              <button type="button" role="checkbox" aria-checked={e.fait} aria-label={e.libelle} onClick={e.cocher}
                className="-ml-[13px] -mt-[11px] w-11 h-11 flex items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-vert">
                {rond(e.fait)}
              </button>
            ) : <span aria-hidden className="mt-0.5">{rond(e.fait)}</span>}
            <span className="min-w-0">
              <span className={e.fait ? 'block text-sm text-gris' : 'block text-sm font-bold text-indigo'}>
                {e.titre}<span className="sr-only">{e.fait ? ', fait' : ', à faire'}</span>
              </span>
              {e.texte && <span className="block mt-0.5 text-t-detail text-gris leading-relaxed">{e.texte}</span>}
            </span>
          </li>
        ))}
      </ol>
      {questionnaire && (
        <p className="p-3 rounded-bloc bg-sauge-clair text-t-note text-gris leading-relaxed">
          {motsDuQuestionnaire('pourBienDemarrer', pointDuDimanche, !acheteur)}
        </p>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={() => { setMasquee(true); if (!demonstration) masquerDemarrage(planId).catch(() => {}); }}
          className="min-h-11 text-t-detail font-bold text-gris">
          Masquer
        </button>
      </div>
    </Carte>
  );
}
