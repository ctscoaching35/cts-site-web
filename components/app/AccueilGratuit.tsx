import Link from 'next/link';
import clsx from 'clsx';
import type { Acces } from '@/lib/app/acces';
import s from './habillage/habillage.module.css';
import { Ic, LogoPuce, Pastille } from './habillage/Pieces';

// L'accueil de l'app gratuite (lot 1 : maquette validée par le coach le 30/11/2026, écran A, textes mot pour mot, bios
// comprises) : le titre, les trois entrées, le calendrier, puis le coaching présenté par ses deux coachs — la seule photo
// de personnes de l'app. Les phrases de la maquette qui annoncent une alerte d'inscription sont retirées : les alertes ne
// sont pas codées. « Choisir un plan » mène à /app/aller-plus-loin, qui dit si les plans sont ouverts (comme avant).
export default function AccueilGratuit({ acces }: { acces: Pick<Acces, 'cas' | 'email'> }) {
  return (
    <main className={s.racine}>
      <div className={clsx(s.bandeau, s.contours)}>
        <div className={s.heroTop}>
          <LogoPuce href="/app" />
          {acces.cas === 'gratuit'
            ? <Pastille href="/app/compte" initiales={(acces.email ?? '').trim().charAt(0).toUpperCase() || 'CTS'} />
            : <Link href="/app/me-connecter" className={clsx(s.lienClair, s.press)}>Me connecter</Link>}
        </div>
        <div className={s.heroTxt}>
          <span className={s.eyebrow}>L’app gratuite</span>
          <h1>Connais ton profil. Comprends ta course.</h1>
          <p>Tes tests, tes zones, ce que ta course demande à ton corps : les repères de deux kinés, en accès libre.</p>
        </div>
        <Cime />
      </div>

      <div className={clsx(s.corps, s.monte)}>
        <div className={s.duo}>
          <Link href="/app/profil?test=1" className={clsx(s.tuile, s.v, s.press)}>
            <svg className={s.deco} viewBox="0 0 24 24" aria-hidden="true"><path d="M1 14h5l2-7 3.5 12 2.5-8 2 3h7" /></svg>
            <span className={s.rond}><Ic p="test" taille="m" /></span>
            <b>Faire un test</b>
            <span className={s.t}>Tes zones et ton style de coureur.</span>
          </Link>
          <Link href="/app/courses/nouvelle" className={clsx(s.tuile, s.m, s.press)}>
            <svg className={s.deco} viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21 8 8l4.5 7 3.5-5 7 11" /><path d="M4 23l4.5-8M12 23l4-6" /></svg>
            <span className={s.rond}><Ic p="fiche" taille="m" /></span>
            <b>Comprendre ma course</b>
            <span className={s.t}>Importe ta trace GPX : pentes, effort, nutrition.</span>
          </Link>
        </div>

        <Link href="/app/courses" className={clsx(s.affiche, s.press)}>
          {/* La photo en entier, à ses proportions (retour du coach, 01/12) : jamais recadrée. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/gourde.jpg" alt="" width={901} height={1350} />
          <span className={s.rang}>
            <span className={s.txt}><span className={s.eyebrow}>Avec un compte gratuit</span><b>Ton calendrier de courses</b><span>Ta saison d’un coup d’œil.</span></span>
            <Ic p="chevron" />
          </span>
        </Link>

        <Link href="/app/bibliotheque" className={clsx(s.rang, s.press)}>
          <span className={clsx(s.rond, s.m)}><Ic p="livre" taille="m" /></span>
          <span className={s.txt}><b>Lire la bibliothèque</b><span>Les fiches de Juliette et Romain, kinés du sport, fondées sur la littérature.</span></span>
          <Ic p="chevron" />
        </Link>

        {acces.cas === 'visiteur' && (
          <p className={s.note}>
            Sans compte, tu vois tes résultats. Pour les garder sur ton téléphone et ton ordinateur, ton e-mail suffit, sans mot de passe.{' '}
            <Link href="/app/me-connecter">Créer mon compte ›</Link>
          </p>
        )}

        <section className={s.coaching} aria-labelledby="t-coaching">
          <figure className={s.coachingPhoto}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/coachs.jpg" alt="Romain et Juliette rient au bord de l’eau après une sortie" width={1200} height={801} />
            <figcaption>Romain et Juliette</figcaption>
          </figure>
          <div className={clsx(s.coachingIn, s.contours)}>
            <span className={s.eyebrow}>Aller plus loin</span>
            <h2 id="t-coaching">Envie qu’on te suive jusqu’au départ ?</h2>
            <p>On est Romain et Juliette, kinés du sport depuis plus de 10 ans et coachs trail. On part de ta vie de tous les jours, de ton terrain de jeu et de ce que ta course demande, puis on adapte tes séances chaque semaine.</p>
            <p className={s.coachsTitre}>Tous les deux kinés sur l’UTMB Mont-Blanc.</p>
            <div className={s.coachs}>
              <div className={s.coach}><b>Romain</b><span>Kiné du sport à Rennes</span><span>Spécialiste des formats courts au trail long</span><span>UTMB Index 737</span><span>Court sur les sentiers bretons</span></div>
              <div className={s.coach}><b>Juliette</b><span>Kiné du sport à Annecy</span><span>Spécialiste des formats longs</span><span>Finisher de l’UTMB</span><span>Court au pied des Aravis, près d’Annecy</span></div>
            </div>
            <div className={s.portes}>
              <div className={clsx(s.porte, s.pourCoaching)}>
                <h3>Le coaching</h3>
                <div className={s.prix}><b>89&nbsp;€ <small>/ mois</small></b><span>Nombre d’athlètes limité</span></div>
                <p>Un coach te suit et adapte ta semaine à ta forme et à ta vie.</p>
                <div className={s.etapes}>Le questionnaire <Ic p="fleche" taille="xs" /> on te contacte</div>
                <Link href="/app/coaching" className={clsx(s.btn, s.press)}>Demander un coaching</Link>
              </div>
              <div className={clsx(s.porte, s.pourPlan)}>
                <h3>Le plan adaptatif</h3>
                <p>Un plan de 3, 4 ou 6 mois qui s’adapte chaque semaine à ce que tu cours.</p>
                <div className={s.etapes}>Le questionnaire <Ic p="fleche" taille="xs" /> le paiement <Ic p="fleche" taille="xs" /> ton plan démarre</div>
                <Link href="/app/aller-plus-loin" className={clsx(s.btn, s.clair, s.press)}>Choisir un plan</Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

// Illustration (pas une course) : de la ville au sommet, sous forme de profil.
function Cime() {
  const d = 'M0 128H96C120 128 132 120 150 112S182 118 204 96S236 62 256 70S284 44 304 34S332 16 346 14S374 34 390 44';
  return (
    <svg className={s.cime} viewBox="0 0 390 190" aria-hidden="true">
      <g fill="#FFFFFF" fillOpacity=".08">
        {[[8, 100, 14], [25, 86, 12], [40, 106, 16], [59, 94, 10], [72, 110, 17], [92, 103, 11], [106, 116, 13]].map(([x, y, w]) => (
          <rect key={x} x={x} y={y} width={w} height={190 - y} />
        ))}
      </g>
      <path d="M118 190V124c40-8 70-52 106-60s46 16 76-12 52-24 90-8v146z" fill="#FFFFFF" fillOpacity=".06" />
      <path d={`${d}V190H0z`} fill="#8FD1C3" fillOpacity=".2" />
      <path d="M346 14V190" stroke="#FFFFFF" strokeOpacity=".22" strokeWidth="1" strokeDasharray="2 5" />
      <path className={s.trace} pathLength={1} d={d} fill="none" stroke="#8FD1C3" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="128" r="4.5" fill="#2F2D4E" stroke="#8FD1C3" strokeWidth="2.4" />
      <path d="M346 14V-8" stroke="#F3F7F0" strokeWidth="2" strokeLinecap="round" />
      <path d="M346 -8h15l-4 5 4 5h-15z" fill="#F3F7F0" />
      <circle cx="346" cy="14" r="5" fill="#F3F7F0" />
    </svg>
  );
}
