import Link from 'next/link';
import clsx from 'clsx';
import { LIEN } from '../Ui';
import { CLASSES, NOM_CLASSE, phraseClasse, type Classe, type ReponseCourseLibre } from '@/lib/app/courseLibre';
import { nomDeZone, texteAllure, texteFc } from '@/lib/app/dossierTexte';
import { TEXTE_DESCENTE, type TerrainDuJourJ } from '@/lib/app/effortTerrain';

// Les deux blocs du dossier de course que le dossier du gratuit (DossierCourse) et le dossier de l'objectif d'un acheteur ou d'un
// coaché (app/app/plan/course) partagent : le type de la course et l'effort du jour J. Leur texte est celui du moteur
// (POST /v1/course-libre) ; ils rendent le CONTENU d'une partie (la carte et son titre sont ceux de l'appelant).

// Les quatre classes et leurs seuils (doctrine du 18/11/2026 ; noms affichés du 02/12/2026 : roulant, vallonné, raide, très raide).
const ECHELLE: Record<Classe, { titre: string; seuil: string }> = {
  roulant: { titre: NOM_CLASSE.roulant, seuil: 'moins de 10 m/km' },
  vallonne: { titre: NOM_CLASSE.vallonne, seuil: '10 à 30 m/km' },
  montagne: { titre: NOM_CLASSE.montagne, seuil: '30 à 50 m/km' },
  montagne_raide: { titre: NOM_CLASSE.montagne_raide, seuil: '50 m/km et plus' },
};

// Le type de la course : sa phrase est écrite avec les noms de l'app (le moteur dit encore « montagne »), l'échelle les quatre seuils.
export function TypeDeLaCourse({ classe }: { classe: Classe; libelle?: string }) {
  return (
    <>
      <p className="font-bold text-indigo">{phraseClasse(classe)}</p>
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" aria-label="Les quatre types de course">
        {CLASSES.map((k) => (
          <li key={k} aria-current={k === classe ? 'true' : undefined}
            className={clsx('rounded-xl px-2 py-2.5 text-center', k === classe ? 'bg-teal text-white' : 'bg-sand text-gris')}>
            <span className="block text-t-detail font-extrabold">{ECHELLE[k].titre}</span>
            <span className="block text-t-sur leading-snug">{ECHELLE[k].seuil}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

// L'effort du jour J : la grille du moteur, et, avec des repères, leurs FC et allures. nom : le nom d'une zone (celui de « Tes
// zones » quand le dossier en a). profilHref : où faire un test, pour qui n'a pas encore de repères (null : pas de lien).
export function EffortDuJourJ({ effort: e, nom = nomDeZone, profilHref = null, terrain = null }: {
  effort: ReponseCourseLibre['effort_jour_j']; nom?: (zone: string) => string; profilHref?: string | null;
  // Les chiffres de la course pour la côte et la descente (lib/app/effortTerrain.ts).
  terrain?: TerrainDuJourJ | null;
}) {
  // Une seule zone sur la ligne : son nom est déjà au-dessus (« Tempo »), la ligne ne dit que la FC et l'allure. Plusieurs zones : chacune se nomme.
  const chiffre = (liste: NonNullable<typeof e.chiffres>['plat'] | undefined, avecAllure: boolean) => {
    const lignes = (liste ?? []).map((x) => {
      const morceaux = [texteFc(x.fc), avecAllure ? texteAllure(x.allure) : null].filter(Boolean);
      return morceaux.length ? { zone: nom(x.zone), texte: morceaux.join(' · ') } : null;
    }).filter((x): x is { zone: string; texte: string } => Boolean(x));
    return lignes.map((l) => (lignes.length > 1 ? `${l.zone} : ${l.texte}` : l.texte));
  };
  const chiffresPlat = chiffre(e.chiffres?.plat, true);
  const chiffresCote = chiffre(e.chiffres?.cote, false);
  return (
    <>
      <p className="font-semibold text-indigo">Pour {e.duree} d’effort :</p>
      <dl className="space-y-4">
        <div>
          <dt className="text-t-note font-bold text-gris">Sur le plat</dt>
          <dd className="font-bold text-indigo">{e.plat.libelle}</dd>
          {chiffresPlat.map((x) => <dd key={x} className="text-t-detail">{x}</dd>)}
        </div>
        <div>
          <dt className="text-t-note font-bold text-gris">Dans les côtes{terrain?.cote ? ` · ${terrain.cote}` : ''}</dt>
          <dd className="font-bold text-indigo">{e.cote.libelle}</dd>
          {chiffresCote.map((x) => <dd key={x} className="text-t-detail">{x}</dd>)}
          {terrain?.marche && <dd className="text-t-note text-gris">{terrain.marche}</dd>}
        </div>
        <div>
          <dt className="text-t-note font-bold text-gris">En descente{terrain?.descente ? ` · ${terrain.descente}` : ''}</dt>
          <dd className="text-t-detail">{TEXTE_DESCENTE}</dd>
        </div>
      </dl>
      {e.note && <p className="text-t-detail font-semibold text-indigo">{e.note}</p>}
      {!e.chiffres && profilHref && (
        <Link href={profilHref} className={LIEN}>Fais ton test pour avoir tes FC et tes allures ›</Link>
      )}
    </>
  );
}
