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
import { SaisonApercu } from '../saison/CalendrierSaison';
import { valeursDeZone } from '../habillage/Zones';
import { Ic } from '../habillage/Pieces';
import { COURSE_EXEMPLE, pentesExemple, profilDeCourseExemple, profilExemple } from '@/lib/app/coureurExemple';

export const AJOUT_AVEC_COMPTE = `/app/me-connecter?suite=${encodeURIComponent('/app/courses?ajout=1')}`;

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
        <Apport picto="pouls" titre="L’allure et la FC à tenir" texte="Dans tes zones, une fois tes tests faits." />
        <Apport picto="nutrition" titre="Ta stratégie de nutrition" texte="Ce que tu bois et ce que tu manges pendant la course." />
      </ul>
      <BlocSauge titre="Ce que ça donne" droite={<MarqueExemple />}><FicheApercu /></BlocSauge>
      <Link href="/app/courses/nouvelle" className={clsx(s.btn, s.press)}>Créer ma fiche</Link>
    </section>
  );
}

// La fiche du coureur inventé, en petit (coach, 05/12/2026) : l'en-tête, le profil, et trois repères tirés de vraies sources :
// la part de montée de son profil, son allure de tempo (ses zones d'exemple), la nutrition du calculateur de l'app pour 2 h 15
// (niveau intermédiaire, temps tempéré : 45 à 55 g de glucides, 500 à 700 mL par heure).
function FicheApercu() {
  const montee = Math.round(pentesExemple().filter(([cle]) => cle.startsWith('montee')).reduce((a, [, , p]) => a + p, 0));
  const tempo = valeursDeZone(3, profilExemple()).allure;
  const tuiles: [string, string, string][] = [
    ['Montées', `${montee} %`, 'du parcours'],
    ['Allure tempo', tempo.connue ? tempo.texte : 'RPE 6', tempo.connue ? 'au km, sur le plat' : ''],
    ['Nutrition', '45 à 55 g', 'de glucides par heure'],
  ];
  return (
    <div className={s.ficheApercu}>
      <p className={s.ficheApercuTete}><b>{COURSE_EXEMPLE.nom}</b><span>{COURSE_EXEMPLE.km} km · {COURSE_EXEMPLE.dplus} m D+ · {COURSE_EXEMPLE.temps} visées</span></p>
      <ProfilCourse points={profilDeCourseExemple()} />
      <ul className={s.tuiles}>
        {tuiles.map(([nom, valeur, sous]) => <li key={nom}><span>{nom}</span><b>{valeur}</b><small>{sous}</small></li>)}
      </ul>
    </div>
  );
}

// Le compte, dit à part (coach, 05/12/2026) : pourquoi il sert (tout garder), où (téléphone et ordinateur), et ce qu'il coûte (un e-mail).
export function EncartCompte() {
  return (
    <section className={clsx(s.carte, s.encartCompte)}>
      <span className={s.encartPicto}><Ic p="cadenas" /></span>
      <div>
        <h3>Un compte gratuit pour tout garder</h3>
        <p>Ton calendrier et tes fiches, sur ton téléphone et ton ordinateur. Ton e-mail suffit, sans mot de passe.</p>
      </div>
      <Link href="/app/me-connecter" className={clsx(s.btn, s.contour, s.press)}>Créer mon compte</Link>
    </section>
  );
}
