import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage.module.css';
import { Ic } from './Pieces';

// Les deux blocs communs aux accueils de l'app gratuite (lot 2, maquette v5 validée par le coach) : le fil de l'app, et la
// place fixe d'accompagnement. Le plan adaptatif n'y paraît que si les plans sont en vente (planOuvert, lib/planAcces.ts) ;
// sinon le coaching seul. « Choisir un plan » mène à /app/aller-plus-loin.
const ETAPES = [
  ['Je me connais', 'mes tests, mes zones'],
  ['Je comprends ma course', 'sa fiche, à partir de sa trace'],
  ['Je vois quoi travailler', 'les fiches de la bibliothèque'],
] as const;

export function Filo() {
  return (
    <section className={s.filo} aria-label="Le fil de l’app">
      <span className={s.eyebrow}>Le fil de l’app</span>
      <ol>
        {ETAPES.map(([titre, texte], i) => (
          <li key={titre}><i>{i + 1}</i><b>{titre}</b><span>{texte}</span></li>
        ))}
      </ol>
    </section>
  );
}

// coachs : la photo et la présentation des deux coachs (l'accueil du visiteur seulement).
export function PlaceFixe({ planOuvert, coachs = false }: { planOuvert: boolean; coachs?: boolean }) {
  return (
    <section className={clsx(s.offres, s.contours)} aria-labelledby="t-aller-plus-loin">
      <span className={s.eyebrow}>Aller plus loin</span>
      <h2 id="t-aller-plus-loin">Envie qu’on te suive jusqu’au départ ?</h2>
      {coachs && (
        <>
          <figure className={s.offresPhoto}>
            {/* La photo en entier, à ses proportions : jamais recadrée. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/coachs.jpg" alt="Romain et Juliette rient au bord de l’eau après une sortie" width={1200} height={801} />
            <figcaption>Romain et Juliette</figcaption>
          </figure>
          <p>On est Romain et Juliette, kinés du sport depuis plus de 10 ans et coachs trail. On part de ta vie de tous les jours, de ton terrain de jeu et de ce que ta course demande, puis on adapte tes séances chaque semaine.</p>
          <p>Tous les deux kinés sur l’UTMB Mont-Blanc.</p>
          <div className={s.coachs}>
            <div className={s.coach}><b>Romain</b><span>Kiné du sport à Rennes</span><span className={s.sp}>Trails courts, maratrails, trails longs</span><span>UTMB Index 737</span><span>Court sur les sentiers bretons</span></div>
            <div className={s.coach}><b>Juliette</b><span>Kiné du sport à Annecy</span><span className={s.sp}>Trails longs et ultra</span><span>Finisher de l’UTMB</span><span>Court au pied des Aravis, près d’Annecy</span></div>
          </div>
        </>
      )}
      <div className={clsx(s.porte, s.pourCoaching)}>
        <h3>Le coaching individualisé</h3>
        <div className={s.prix}><b>89&nbsp;€ <small>/ mois</small></b><span>Nombre d’athlètes limité</span></div>
        <p>Un coach te suit et adapte ta semaine à ta forme et à ta vie.</p>
        <div className={s.etapes}>Le questionnaire <Ic p="fleche" taille="xs" /> on te contacte</div>
        <Link href="/app/coaching" className={clsx(s.btn, s.press)}>Demander un coaching</Link>
      </div>
      {planOuvert && (
        <div className={clsx(s.porte, s.pourPlan)}>
          <h3>Le plan adaptatif</h3>
          <p>Un plan de 3, 4 ou 6 mois qui s’adapte chaque semaine à ce que tu cours.</p>
          <div className={s.etapes}>Le questionnaire <Ic p="fleche" taille="xs" /> le paiement <Ic p="fleche" taille="xs" /> ton plan démarre</div>
          <Link href="/app/aller-plus-loin" className={clsx(s.btn, s.clair, s.press)}>Choisir un plan</Link>
        </div>
      )}
    </section>
  );
}
