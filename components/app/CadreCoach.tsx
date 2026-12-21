import { coachesEnPause } from '@/lib/app/pauseCoaches';
import Link from 'next/link';
import clsx from 'clsx';
import { Deconnexion } from './BoutonsCompte';
import { Corps, Page } from './habillage/Bandeau';
import { Ic, LogoPuce } from './habillage/Pieces';
import s from './habillage/habillage.module.css';
import LienDemandes from './LienDemandes';
import LiensFermesEnDemonstration from './LiensFermesEnDemonstration';
import { demonstrationCoachOuverte, jourSimuleEnClair, MOMENTS } from '@/lib/app/demonstrationCoach';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { liensDuMenu, rubriqueActive, rubriqueDeLaPastille, type RubriqueCoach } from '@/lib/app/espaceCoachSimple';

// Le cadre de l'espace coach. Trame visuelle, famille 3 (03/12/2026) : la page s'ouvre sur le bandeau indigo, qui porte le menu,
// le titre de la page et son action ; avant, un menu à gauche sur ordinateur (maquettes du 19/10 et du 24/10/2026). L'espace réorganisé par athlète (décision « 1A » du coach et maquette
// validée le 08/11/2026, « tout A ») : trois entrées, Mes athlètes (l'accueil : la liste, puis la page de chacun),
// Urgent (la seule vue transversale, regardée chaque jour, avec sa pastille) et Chiffres (sa comptabilité). « Cette
// semaine » et « Dimanche » ne sont plus dans le menu : fondues dans la liste, la page de chaque athlète et « Urgent ».
// Plus de Bibliothèque (décision coach du 20/10/2026) ni de lien « Voir l'app d'un athlète » : chaque version se voit par
// son propre compte (coach, coaché, acheteur).
// Lot A2 de l'app gratuite : « Demandes », les demandes de coaching (le premier coach de CTS_COACHS, app gratuite ouverte seulement).
// SOUS LA 9.x (décision 220 du coach, 24/11/2026 : « un seul endroit pour ce qui est à faire ») : plus d'entrée « Urgent », ses points sont dans
// « Mes athlètes » et la pastille y passe (lib/app/espaceCoachSimple.ts). Sous la 8.x, le menu est celui d'avant.
export type { RubriqueCoach };

// urgents : le nombre d'athlètes qui ont au moins une ligne dans « Urgent », le même sur chaque page qui le donne. Plus de
// nom du coach ni de « Nolio relié » en bas du menu (décision coach du 04/11/2026).
export default async function CadreCoach({ actif: demande, urgents = 0, titre, surtitre = 'Espace coach', phrase = null, sous = null, retour = null, action = null, children }: {
  actif: RubriqueCoach; urgents?: number; children: React.ReactNode;
  // Le bandeau de la page (trame visuelle, famille 3) : son titre, une phrase, ce qui se lit sous le titre (des pastilles), le retour, et à droite l'action de la page.
  titre?: string; surtitre?: string; phrase?: React.ReactNode; sous?: React.ReactNode; retour?: { href: string; libelle: string } | null; action?: React.ReactNode;
}) {
  const v9 = await moteurEstV9().catch(() => false);
  const liens = liensDuMenu(v9);
  // Coaching en pause (07/12/2026) : « Mes athlètes » et « Demandes », plus « Chiffres » (21/12/2026) : les acheteurs de plans et « Arrêter cette préparation » y sont.
  const montres = coachesEnPause() ? liens.filter(([cle]) => cle === 'athletes' || cle === 'chiffres') : liens;
  const actif = rubriqueActive(demande, v9);
  const pastille = rubriqueDeLaPastille(v9);
  return (
    <>
      <Page>
        <header className={clsx(s.bandeau, s.court, s.contours)}>
          <div className={clsx(s.heroTop, s.coach)}>
            <LogoPuce href="/app/coach" />
            <nav aria-label="Espace coach" className={s.menuCoach}>
              {montres.map(([cle, titreDuLien, href]) => (
                <Link key={cle} href={href} aria-current={cle === actif ? 'page' : undefined}>
                  <span>{titreDuLien}</span>
                  {cle === pastille && urgents > 0 && (
                    <span className={s.compte}>{urgents}</span>
                  )}
                </Link>
              ))}
              <LienDemandes actif={actif === 'demandes'} />
            </nav>
            {/* Changer de compte : coach, coaché ou acheteur, chacun voit sa version par son compte. */}
            <Deconnexion menu />
          </div>
          {titre && (
            <div className={s.teteCoach}>
              <div className={clsx(s.heroTxt, s.court)}>
                {retour && <Link href={retour.href} className={clsx(s.lienClair, s.retour, s.press)}><Ic p="chevron" />{retour.libelle}</Link>}
                <span className={s.eyebrow}>{surtitre}</span>
                <h1>{titre}</h1>
                {phrase && <p>{phrase}</p>}
                {sous && <div className={s.sous}>{sous}</div>}
              </div>
              {action && <div className={s.teteAction}>{action}</div>}
            </div>
          )}
        </header>
        <Corps className={s.outil}>{children}</Corps>
      </Page>
      {demonstrationCoachOuverte() && <><LiensFermesEnDemonstration /><Demonstration /></>}
    </>
  );
}

// La démonstration (lib/app/demonstrationCoach.ts, développement seulement) : posée par-dessus la page, repliée, pour ne
// rien changer à sa mise en page ; le jour simulé et ses moments.
function Demonstration() {
  return (
    <details className="fixed bottom-3 left-3 z-50 max-w-[calc(100vw-1.5rem)] w-[14.5rem] rounded-champ bg-indigo-nuit text-blanc text-t-note shadow-fenetre ring-1 ring-verre-bord">
      <summary className="cursor-pointer list-none px-3 py-2 font-bold">Démonstration · {jourSimuleEnClair()}</summary>
      <div className="px-3 pb-3 space-y-2 text-sur-indigo-discret">
        <p>Onze coachés fictifs ; rien ne s’enregistre, rien ne part dans Nolio, les liens vers les vrais sites sont fermés. Le jour simulé :</p>
        <ul className="space-y-1">
          {MOMENTS.map(([jour, texte]) => <li key={jour}><a href={`?jour=${jour}`} className="font-semibold text-menthe underline">{texte}</a></li>)}
        </ul>
      </div>
    </details>
  );
}
