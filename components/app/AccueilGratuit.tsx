import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic, LogoPuce, Photo, type PICTOS } from './habillage/Pieces';
import { PlaceFixe } from './habillage/PlaceFixe';
import type { Famille } from '@/lib/app/bibliotheque';
import { fichesEnAvant, VITRINE_VISITEUR } from '@/lib/app/vitrine';

// L'accueil du visiteur (lot 2, maquette v5 validée par le coach, écran 1) : le surtitre « City to Summit », les quatre
// piliers, des fiches en vitrine (les vraies), puis la place fixe d'accompagnement avec les deux coachs, et les photos
// des coachs, toujours en entier. Chaque phrase d'un pilier dit ce qui existe : ni agenda ni e-mail d'ouverture des
// inscriptions, qui ne sont pas codés.
export default function AccueilGratuit({ familles, planOuvert }: { familles: Famille[]; planOuvert: boolean }) {
  return (
    <main className={s.racine}>
      <div className={clsx(s.bandeau, s.heroVisiteur, s.contours)}>
        <div className={s.heroTop}>
          <LogoPuce href="/app" />
          <Link href="/app/me-connecter" data-compte className={clsx(s.lienClair, s.press)}>Me connecter</Link>
        </div>
        <div className={s.heroTxt}>
          <span className={s.eyebrow}>City to Summit</span>
          <h1>Connais ton profil. Comprends ta course.</h1>
          <p>Tes tests, tes zones, ce que ta course demande à ton corps : les repères de deux kinés, en accès libre.</p>
        </div>
        <Cime />
      </div>

      <div className={clsx(s.corps, s.monte)}>
        <div className={s.piliers}>
          <Pilier ton="n" picto="agenda" href="/app/courses" titre="Mon calendrier de courses" texte="Une vue d’ensemble de ta saison, et où en sont tes inscriptions." ou="Voir ma saison" />
          <Pilier ton="v" picto="test" href="/app/profil?test=1" titre="Ma carte d’identité de coureur" texte="Tes tests de terrain définissent tes zones et ton style de coureur." ou="Faire un test" />
          <Pilier ton="m" picto="fiche" href="/app/courses/nouvelle" titre="Comprendre ma course" texte="Sa fiche à partir de la trace GPX : pentes, effort à tenir, nutrition." ou="Importer ma trace" />
          <Pilier ton="b" picto="livre" href="/app/bibliotheque" titre="La bibliothèque" texte="Des fiches courtes de deux kinés du sport, et deux calculateurs." ou="Lire" />
        </div>

        {/* Sur ordinateur, les photos se rangent à côté du texte (transparent sous 1024 px). */}
        <div className={s.accueilDuo}>
        <Photo fichier="sommet" legende="Le trail, même loin de la montagne." alt="Deux personnes sur un rocher, au-dessus d’une rivière et des bois" />

        <div className={s.titreS}><h2>Dans la bibliothèque</h2></div>
        <p className={s.note}>Les fiches de Juliette et Romain, kinés du sport, fondées sur la littérature.</p>
        <Photo fichier="chaussures" alt="Deux paires de chaussures de trail sur des pavés" />
        <div className={s.vitrine}>
          {fichesEnAvant(familles, VITRINE_VISITEUR).map((f) => (
            <Link key={f.slug} href={`/app/bibliotheque/${f.slug}`} className={clsx(s.fichette, s.press)}>
              <span className={s.fa}><i style={{ background: f.couleur }} />{f.famille}</span>
              <b>{f.titre}</b>
              <span className={s.d}>{f.texte}</span>
            </Link>
          ))}
          <Link href="/app/bibliotheque" className={clsx(s.fichette, s.tout, s.press)}><Ic p="livre" /><b>Toutes les fiches</b></Link>
        </div>

        <p className={s.note}>
          Sans compte, tu vois tes résultats. Pour les garder sur ton téléphone et ton ordinateur, ton e-mail suffit, sans mot de passe.{' '}
          <Link href="/app/me-connecter">Créer mon compte ›</Link>
        </p>
        </div>

        <PlaceFixe planOuvert={planOuvert} coachs />
      </div>
    </main>
  );
}

function Pilier({ ton, picto, href, titre, texte, ou }: {
  ton: 'n' | 'v' | 'm' | 'b'; picto: keyof typeof PICTOS; href: string; titre: string; texte: string; ou: string;
}) {
  return (
    <Link href={href} className={clsx(s.pilier, s[ton], s.press)}>
      <span className={s.rond}><Ic p={picto} taille="m" /></span>
      <b>{titre}</b>
      <span className={s.t}>{texte}</span>
      <span className={s.ou}>{ou}</span>
    </Link>
  );
}

// Illustration (pas une course) : de la ville au sommet, sous forme de profil.
function Cime() {
  const d = 'M0 128H96C120 128 132 120 150 112S182 118 204 96S236 62 256 70S284 44 304 34S332 16 346 14S374 34 390 44S430 82 480 98S600 124 760 128H1200';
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
