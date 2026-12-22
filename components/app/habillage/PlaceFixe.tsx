import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage.module.css';
import { Ic } from './Pieces';
import { BandeIndigo } from './Briques';

// La place fixe d'accompagnement des accueils de l'app gratuite (lot 2, maquette v5 validée par le coach). Le plan
// adaptatif n'y paraît que si les plans sont en vente (planOuvert, lib/planAcces.ts) ; sinon le coaching seul. « Choisir un
// plan » mène à /app/aller-plus-loin. (« Le fil de l'app » est retiré, retour du coach du 01/12/2026.)
// coachs : la photo et la présentation des deux coachs (l'accueil du visiteur seulement).
// prixDes : le plus bas des prix des plans, lu à l'API du moteur (lib/app/prix.ts) ; sans réponse, la carte reste sans prix.
export function PlaceFixe({ planOuvert, coachs = false, prixDes = null }: { planOuvert: boolean; coachs?: boolean; prixDes?: number | null }) {
  return (
    <BandeIndigo className={s.offres} surtitre="Aller plus loin" titre="Envie qu’on te suive jusqu’au départ ?" idTitre="t-aller-plus-loin">
      {coachs && (
        <>
          <figure className={s.offresPhoto}>
            {/* La photo en entier, à ses proportions : jamais recadrée. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/coachs.jpg" alt="Romain et Juliette rient au bord de l’eau après une sortie" width={1200} height={801} />
            <figcaption>Romain et Juliette</figcaption>
          </figure>
          <div className={s.offresTexte}>
          <p>On est Romain et Juliette, kinés du sport depuis plus de 10 ans et coachs trail. On part de ta vie de tous les jours, de ton terrain de jeu et de ce que ta course demande, puis on adapte tes séances chaque semaine.</p>
          <p>Tous les deux kinés sur l’UTMB Mont-Blanc.</p>
          <div className={s.coachs}>
            <div className={s.coach}><b>Romain</b><span>Kiné du sport à Rennes</span><span>Formé avec La Clinique du Coureur</span><span className={s.sp}>Trails courts, maratrails, trails longs</span><span>UTMB Index 737</span><span>S’entraîne sur les sentiers bretons</span></div>
            <div className={s.coach}><b>Juliette</b><span>Kiné du sport à Annecy</span><span>D.U. Trail Running, Université de Besançon</span><span className={s.sp}>Trails longs et ultra</span><span>Finisher de l’UTMB</span><span>S’entraîne au pied des Aravis, près d’Annecy</span></div>
          </div>
          <Link href="/app/le-coaching" className={s.enLigneClair}>En savoir plus sur le coaching ›</Link>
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
          <h3>Le plan d’entraînement</h3>
          {prixDes !== null && <div className={s.prix}><b><small>dès</small> {prixDes}&nbsp;€</b><span>Paiement unique</span></div>}
          <p>Un plan de 3, 4 ou 6 mois, écrit d’après ta course, ton profil et ta semaine type.</p>
          <div className={s.etapes}>Le questionnaire <Ic p="fleche" taille="xs" /> le paiement <Ic p="fleche" taille="xs" /> ton plan démarre</div>
          <Link href="/app/aller-plus-loin" className={clsx(s.btn, s.clair, s.press)}>Choisir un plan</Link>
        </div>
      )}
    </BandeIndigo>
  );
}
