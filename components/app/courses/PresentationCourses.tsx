'use client';

/**
 * La page Courses du visiteur, revue avec le coach le 05/12/2026 (« rendre ça attractif, pro, épuré ») : comme une app pro sur une page
 * vide, chaque bloc dit en quelques lignes ce qu'il apporte et n'a qu'un bouton ; le calendrier montre une image marquée « Exemple »,
 * la fiche non (une mini fiche ne la représentait pas, coach, 05/12/2026 : elle se découvre en la créant). Le compte
 * se demande au moment où il sert : « Ajouter ma première course » passe par la connexion, puis revient sur l'ajout.
 * Rien d'annoncé qui n'existe pas : les rappels d'inscription ne sont pas codés, ils ne sont pas cités.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { BlocSauge } from '../habillage/Briques';
import { MarqueExemple } from '../Exemples';
import { Apport } from '../ProfilGratuit';
import { SaisonApercu } from '../saison/CalendrierSaison';
import { Ic } from '../habillage/Pieces';

export const AJOUT_AVEC_COMPTE = `/app/me-connecter?suite=${encodeURIComponent('/app/courses?ajout=1')}`;

export function BlocCalendrier({ jour }: { jour: string }) {
  return (
    <>
      <div className={s.titreS}><h2>Ta saison, en un coup d’œil</h2></div>
      <section className={s.carte}>
        <ul className={s.points}>
          <Apport picto="agenda" titre="Tes objectifs et tes préparations" texte="Tes objectifs et tes courses de préparation, mois par mois." />
          <Apport picto="coche" titre="Où en est chaque inscription" texte="À venir, ouvertes, tirage au sort, liste d’attente, dossard obtenu." />
          <Apport picto="drapeau" titre="Le compte à rebours" texte="Les jours qui restent jusqu’à ta course, calculés pour toi." />
        </ul>
        <BlocSauge titre="Ce que ça donne" droite={<MarqueExemple />}><SaisonApercu jour={jour} /></BlocSauge>
        <Link href={AJOUT_AVEC_COMPTE} className={clsx(s.btn, s.press)}>Ajouter ma première course</Link>
      </section>
    </>
  );
}

export function BlocFiche() {
  return (
    <section className={s.carte}>
      <ul className={s.points}>
        <Apport picto="fiche" titre="Le profil et les pentes" texte="Lus sur la trace GPX de ta course." />
        <Apport picto="objectif" titre="Les déterminants de la réussite" texte="Ce qui compte sur cette course, physiquement et techniquement, en montée comme en descente." />
        <Apport picto="pouls" titre="L’allure et la FC à tenir" texte="Dans tes zones, une fois tes tests faits." />
        <Apport picto="nutrition" titre="Ta stratégie de nutrition" texte="Ce que tu bois et ce que tu manges pendant la course." />
      </ul>
      <Link href="/app/courses/nouvelle" className={clsx(s.btn, s.press)}>Créer ma fiche</Link>
    </section>
  );
}

// Le compte, dit à part (coach, 05/12/2026) : pourquoi il sert (tout garder), où (téléphone et ordinateur), et ce qu'il coûte (un e-mail).
export function EncartCompte() {
  return (
    <section className={clsx(s.carte, s.encartCompte)}>
      <span className={s.encartPicto}><Ic p="cadenas" /></span>
      <div>
        <h3>Garde tout, partout</h3>
        <p>Ton calendrier et tes fiches, sur ton téléphone comme sur ton ordinateur. Ton e-mail suffit : pas de mot de passe à retenir.</p>
      </div>
      <Link href="/app/me-connecter" className={clsx(s.btn, s.contour, s.press)}>Créer mon compte</Link>
    </section>
  );
}
