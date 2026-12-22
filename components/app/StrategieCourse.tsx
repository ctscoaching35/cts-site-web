import Link from 'next/link';
import { dureeDesLignes, fichesSelonLaDuree } from '@/lib/app/fichesSelonDuree';
import { Lignes } from './Texte';
import { ficheParSlug, lireBibliotheque } from '@/lib/app/bibliotheque';
import { dateLongue } from '@/lib/app/plan';
import type { Strategie } from '@/lib/app/strategie';
import { BOUTON, BOUTON_DANGER } from './Ui';
import ConsignesStrategie from './ConsignesStrategie';

// La stratégie de course (décisions coach du 19/10/2026) : la durée d'effort visée, puis le calculateur « Ta
// nutrition en course », prérempli avec cette durée et le niveau (pour la course, le calculateur fait foi : la fiche ne
// donne plus de g/h ; les repères du moteur restent ceux des sorties longues). Dessous, les fiches de la bibliothèque
// qui préparent la course, de la check-list à la nutrition : elles remplacent les conseils génériques de la semaine
// de course, du matin, de pendant et d'après, trop vagues (retour du coach du 19/10/2026). Titres et résumés lus dans
// l'index de la bibliothèque, jamais recopiés. fiche : l'adresse d'une fiche par son slug ; externe : des liens de page
// (la fiche privée, hors de l'app) ; ultra : au-delà de 8h d'effort (jour_j.fiche_ultra). strategie : celle que
// l'athlète a gardée (décision coach du 20/10/2026, « les quatre repères ») ; effacer, dans l'app seulement.
const FICHES_DE_COURSE = ['checklist', 'nutrition-avant-course', 'nutrition', 'ultra'];

// C30 (audits du 05/11/2026) : la durée d'effort n'est plus redite ici (le pavé « Temps visé » de la fiche la dit) ; la
// stratégie gardée sans second titre emboîté, dans un encadré arrondi ; « Effacer ma stratégie » demande confirmation.
export default function StrategieCourse({ lignes, href, fiche, ultra, externe = false, strategie = null, effacer }: {
  lignes: [string, string][]; href: string; fiche: (slug: string) => string; ultra: boolean; externe?: boolean;
  strategie?: Strategie | null; effacer?: () => Promise<void>;
}) {
  // Hors de l'app (la fiche privée d'un coaché, externe), sans pavé « Temps visé » au-dessus : la durée reste.
  const duree = externe ? lignes.find(([cle]) => cle.startsWith('Durée')) : undefined;
  const bouton = BOUTON;
  const familles = lireBibliotheque();
  const fiches = fichesSelonLaDuree(FICHES_DE_COURSE
    .map((slug) => ({ slug, f: ficheParSlug(familles, slug) }))
    .filter((x): x is { slug: string; f: NonNullable<typeof x.f> } => Boolean(x.f))
    .map((x) => ({ ...x, texte: x.f.texte })), dureeDesLignes(lignes), ultra)
    .map((x) => ({ slug: x.slug, f: { ...x.f, texte: x.texte } }));
  const ligne = 'flex items-center justify-between gap-3 min-h-[52px] py-2';
  return (
    <>
      {duree && <Lignes lignes={[duree]} />}
      {strategie ? (
        <div className="bg-sand rounded-xl px-4 py-3">
          <p className="text-xs text-gris">Gardée le {dateLongue(strategie.le).replace(/^\S+ /, '')}</p>
          <dl className="mt-1">
            {strategie.cartes.map((c) => (
              <div key={c.nom} className="grid grid-cols-[6.5rem_1fr] gap-3 py-2 border-b last:border-b-0 border-bord">
                <dt className="text-sm font-bold text-indigo">{c.nom}</dt>
                <dd className="text-sm text-indigo">{c.valeur}{c.sous ? <span className="text-gris"> {c.sous}</span> : null}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-2"><ConsignesStrategie consignes={strategie.consignes} /></div>
        </div>
      ) : (
        <p className="text-sm text-gris leading-relaxed">
          Ta stratégie de course se construit avec le calculateur : il part de ta durée et de ton niveau, et tient compte de
          ton intestin, de la chaleur et de ta sueur. Glucides, boisson, sodium et caféine, heure par heure.
          {!externe && ' Garde-la : elle s’inscrit ici, sans avoir à la refaire.'}
        </p>
      )}
      {externe ? <a href={href} className={bouton}>{strategie ? 'Revoir le détail dans le calculateur' : 'Construis ta stratégie de course'}</a>
        : <Link href={href} className={bouton}>{strategie ? 'Modifier ma stratégie' : 'Construis ta stratégie de course'}</Link>}
      {strategie && effacer && !externe && (
        <details>
          <summary className="cursor-pointer list-none inline-flex items-center min-h-11 text-sm font-semibold text-gris underline underline-offset-2">Effacer ma stratégie</summary>
          <form action={effacer} className="pb-1 space-y-2">
            {/* Validé par le coach le 05/11/2026 (1A). */}
            <p className="text-sm text-gris">Ta stratégie gardée s’efface ; le calculateur reste là pour la refaire.</p>
            <button type="submit" className={BOUTON_DANGER}>Confirmer</button>
          </form>
        </details>
      )}
      {fiches.length > 0 && (
        <div className="pt-3">
          <h3 className="text-t-sur font-bold tracking-[0.12em] uppercase text-gris">À lire avant ta course</h3>
          <ul className="mt-1">
            {fiches.map(({ slug, f }) => {
              const contenu = (
                <>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-indigo">{f.titre}</span>
                    <span className="block text-t-note text-gris mt-0.5 leading-snug">{f.texte}</span>
                  </span>
                  <span aria-hidden className="text-gris">›</span>
                </>
              );
              return (
                <li key={slug} className="border-b last:border-b-0 border-sauge">
                  {externe ? <a href={fiche(slug)} className={ligne}>{contenu}</a>
                    : <Link href={fiche(slug)} className={ligne}>{contenu}</Link>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
