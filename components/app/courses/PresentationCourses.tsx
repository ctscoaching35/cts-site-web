'use client';

/**
 * La page Courses du visiteur, revue avec le coach le 05/12/2026 (« rendre ça attractif, pro, épuré ») : comme une app pro sur une page
 * vide, chaque bloc dit en trois lignes ce qu'il apporte, montre une seule image marquée « Exemple », et n'a qu'un bouton. Le compte
 * se demande au moment où il sert : « Ajouter ma première course » passe par la connexion, puis revient sur l'ajout.
 * Rien d'annoncé qui n'existe pas : les rappels d'inscription ne sont pas codés, ils ne sont pas cités.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { BlocSauge } from '../habillage/Briques';
import { MarqueExemple } from '../Exemples';
import { Apport } from '../ProfilGratuit';
import ProfilCourse from '../ProfilCourse';
import { ObjectifExemple } from '../saison/CalendrierSaison';
import { profilDeCourseExemple } from '@/lib/app/coureurExemple';

export const AJOUT_AVEC_COMPTE = `/app/me-connecter?suite=${encodeURIComponent('/app/courses?ajout=1')}`;
export const PHRASE_COMPTE = 'Ton calendrier et tes fiches se gardent dans ton compte gratuit : ton e-mail suffit, sans mot de passe.';

export function BlocCalendrier({ jour }: { jour: string }) {
  return (
    <>
      <div className={s.titreS}><h2>Ton calendrier de courses</h2></div>
      <section className={s.carte}>
        <ul className={s.points}>
          <Apport picto="agenda" titre="Tes objectifs et tes préparations" texte="Tes objectifs majeurs et tes courses de préparation, mois par mois." />
          <Apport picto="coche" titre="Où en est chaque inscription" texte="À venir, ouvertes, tirage au sort, liste d’attente, dossard obtenu." />
          <Apport picto="drapeau" titre="Le compte à rebours" texte="Les jours qui restent jusqu’à ta course." />
        </ul>
        <BlocSauge titre="Ce que ça donne" droite={<MarqueExemple />}><ObjectifExemple jour={jour} /></BlocSauge>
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
        <Apport picto="pouls" titre="L’allure et la FC à tenir" texte="Dans tes zones, une fois tes tests faits." />
        <Apport picto="nutrition" titre="Ta stratégie de nutrition" texte="Ce que tu bois et ce que tu manges pendant la course." />
      </ul>
      <BlocSauge titre="Ce que ça donne" droite={<MarqueExemple />}><ProfilCourse points={profilDeCourseExemple()} /></BlocSauge>
      <Link href="/app/courses/nouvelle" className={clsx(s.btn, s.press)}>Créer ma fiche</Link>
    </section>
  );
}
