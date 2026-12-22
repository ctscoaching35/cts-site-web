import Link from 'next/link';
import { tableauClair } from '@/lib/app/tronconsClairs';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic, Silhouette } from '../habillage/Pieces';
import { Bandeau, Corps, Page } from '../habillage/Bandeau';
import Modules from './Modules';
import { joursAvant, silhouette } from '@/lib/app/saison';
import ProfilCourse from '../ProfilCourse';
import RepartitionPentes from '../RepartitionPentes';
import { Puces, Tableau } from '../Texte';
import { BlocSauge, TitreSection } from '../habillage/Briques';
import { ANCRES, compteDesModules, modulesDeLaCourse, resumeDeLaFiche } from '@/lib/app/modulesFiche';
import { EffortDuJourJ, TypeDeLaCourse } from './BlocsCourse';
import { LIEN } from '../Ui';
import { nomDeLaCourse, pentesPourBarres, type Dossier, sansMontagne } from '@/lib/app/courseLibre';
import { terrainDuJourJ } from '@/lib/app/effortTerrain';
import { dateLongue } from '@/lib/app/plan';
import ConsignesStrategie from '../ConsignesStrategie';
import { lignesDeZones, nomDeZone, texteAllure, texteFc } from '@/lib/app/dossierTexte';

// Le dossier d'une course sans plan (lot B, maquette « Course » validée le 16/11/2026) : ce que la course demande au corps, l'effort
// du jour J, les zones, la nutrition (la séance type par zone ira avec les tests, sur la page des zones). Les phrases viennent du moteur (POST /v1/course-libre, textes AF
// du moteur 8.470), affichées telles qu'il les rend ; le site ne met que les titres de sections et les liens. Aucun texte ne
// parle de « ta préparation » ni de « ton plan ».
// Ce composant ne lit rien (ni session ni base) : le visiteur (dans son navigateur), le compte gratuit et l'acheteur (sur le
// serveur) l'affichent de la même façon. Les gestes (partager, supprimer, effacer la stratégie) arrivent en `partager`, `pied`
// et `effacerStrategie`, déjà bâtis par la page.
// Depuis le 21/12/2026 (maquette de la page d'une course), les trois parties sont des MODULES qui se déplient sur place, plus
// des volets : leur contenu (ParcoursDeLaFiche, EffortDeLaFiche, NutritionDeLaFiche) sert aussi à la page de la course, dans
// le calendrier. Les ancres #parcours, #jour-j et #nutrition déplient toujours leur partie.
export type FicheDeCourse = { slug: string; titre: string; texte: string };

// Le parcours : le type de la course (sa phrase est écrite avec les noms de l'app, l'échelle les quatre seuils), puis le
// profil, fin, comme dans l'app des acheteurs ; sans trace, la phrase du moteur. apres : de quoi ajouter la trace, sur la page de la course.
export function ParcoursDeLaFiche({ dossier, apres = null }: { dossier: Dossier; apres?: ReactNode }) {
  const r = dossier.reponse;
  const c = r.course;
  const barres = pentesPourBarres(r);
  const t = r.profil.troncons && { ...r.profil.troncons, tableau: tableauClair(r.profil.troncons.tableau) };
  return (
    <>
      <BlocSauge titre="Le type de ta course" droite={<span className={s.mq}>{Math.round(c.densite_mkm)} m D+/km</span>}>
        <TypeDeLaCourse classe={c.classe} libelle={c.classe_libelle} />
      </BlocSauge>
      <BlocSauge titre="Profil de la course">
        {c.trace_ignoree && (
          <p className="font-semibold text-indigo">Ta trace GPX n’a pas pu être lue : le dossier part de la distance et du dénivelé que tu as donnés.</p>
        )}
        {r.profil.points && !c.trace_ignoree ? (
          <>
            <ProfilCourse points={r.profil.points} />
            {barres && <RepartitionPentes pentes={barres} />}
          </>
        ) : (
          r.profil.sans_trace && <p>{sansMontagne(r.profil.sans_trace)}</p>
        )}
        {apres}
      </BlocSauge>
      {t && (t.homogene || t.tableau) && (
        <BlocSauge titre={t.titre}>{t.homogene ? <p>{t.homogene}</p> : t.tableau && <Tableau lignes={t.tableau} />}</BlocSauge>
      )}
    </>
  );
}

// L'effort du jour J (15/12/2026 : une seule partie, elle reprend les chiffres du terrain) : la grille du moteur, et, avec des
// repères, leurs FC et allures ; puis tes zones, avec les repères du profil.
export function EffortDeLaFiche({ dossier, profilHref }: { dossier: Dossier; profilHref: string | null }) {
  const r = dossier.reponse;
  const zones = lignesDeZones(r);
  const nom = (z: string) => zones.find((l) => l.zone === z)?.libelle ?? nomDeZone(z);
  return (
    <>
      <BlocSauge titre="Selon le terrain"><EffortDuJourJ effort={r.effort_jour_j} nom={nom} profilHref={profilHref} terrain={terrainDuJourJ(r)} /></BlocSauge>
      {zones.length > 0 ? (
        <BlocSauge titre="Tes zones">
          <div>
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-2 pb-2 text-t-micro font-bold tracking-[0.08em] uppercase text-gris">
              <span>Zone</span><span>FC</span><span>Allure</span>
            </div>
            <ul>
              {zones.map((z) => (
                <li key={z.zone} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-2 items-center min-h-[46px] border-t border-bord text-t-note text-indigo">
                  <span className="font-bold leading-tight">{z.libelle}</span>
                  <span className={texteFc(z.fc) ? '' : 'text-gris'}>{texteFc(z.fc)?.replace(/^FC /, '') ?? '—'}</span>
                  <span className={texteAllure(z.allure) ? '' : 'text-gris'}>{texteAllure(z.allure)?.replace(' /km', '') ?? '—'}</span>
                </li>
              ))}
            </ul>
            {profilHref && (r.zones?.manque?.length ?? 0) > 0 && <Link href={profilHref} className={LIEN}>Compléter mes tests ›</Link>}
          </div>
        </BlocSauge>
      ) : profilHref && (
        <BlocSauge titre="Tes zones">
          <p>Avec un test, tes zones s’affichent ici, avec tes FC et tes allures.</p>
          <Link href={profilHref} className={LIEN}>Faire un test ›</Link>
        </BlocSauge>
      )}
    </>
  );
}

// La nutrition du jour J : la stratégie gardée (le calculateur, niveau de l'expérience rendu par le moteur), ou de quoi la
// construire. Le calculateur reste sa page à part : le module y mène.
export function NutritionDeLaFiche({ dossier, nutritionHref, effacerStrategie = null }: {
  dossier: Dossier; nutritionHref: string | null; effacerStrategie?: ReactNode;
}) {
  const { strategie } = dossier;
  return (
    <>
      <p className={s.cP}>avec le calculateur CTS</p>
      {strategie ? (
        <>
          <dl className={s.doses}>
            {strategie.cartes.map((k) => (
              <div key={k.nom} className={s.dose}>
                <dt>{k.nom}</dt>
                <dd>{k.valeur}</dd>
                {k.sous ? <small>{k.sous}</small> : null}
              </div>
            ))}
          </dl>
          {strategie.le && <p className={s.aide}>Gardée le {dateLongue(strategie.le).replace(/^\S+ /, '')}</p>}
          <ConsignesStrategie consignes={strategie.consignes} />
        </>
      ) : (
        <p className={s.cP}>
          Ta stratégie de course se construit avec le calculateur : il part de ta durée et de ton niveau, et tient compte de ton
          intestin, de la chaleur et de ta sueur. Glucides, boisson, sodium et caféine, heure par heure.
          {nutritionHref && ' Garde-la : elle s’inscrit ici, sans avoir à la refaire.'}
        </p>
      )}
      {nutritionHref && (
        <Link href={nutritionHref} className={clsx(s.btn, s.press)}>
          {strategie ? 'Modifier ma stratégie' : 'Construis ta stratégie de course'}
        </Link>
      )}
      {strategie && effacerStrategie}
    </>
  );
}

// Les fiches de la bibliothèque à lire avant la course.
export function ALireAvant({ fiches, fiche }: { fiches: FicheDeCourse[]; fiche: (slug: string) => string }) {
  if (!fiches.length) return null;
  return (
    <div className={s.groupe}>
      <TitreSection titre="À lire avant ta course" />
      <div className={clsx(s.liste, s.seule)}>
        {fiches.map((f) => (
          <Link key={f.slug} href={fiche(f.slug)}>
            <span><b>{f.titre}</b><span>{f.texte}</span></span><Ic p="chevron" />
          </Link>
        ))}
      </div>
    </div>
  );
}

// La tête d'une page de course, dans son bandeau : le nom, la date, le compte à rebours, trois chiffres et la silhouette du
// profil. La même pour la fiche de l'app gratuite et pour la course d'un plan (components/app/courses/DossierObjectif.tsx).
export function TeteDeFiche({ surtitre, nom, sous, jm, faits, dessin }: {
  surtitre: string; nom: string; sous: string;
  // Les jours avant le départ (négatif : la course est passée, pas de compte à rebours).
  jm: number; faits: [string, string][]; dessin: number[] | null;
}) {
  return (
    <>
      <div className={s.ficheTitre}>
        <div>
          <span className={s.eyebrow}>{surtitre}</span>
          <h1>{nom}</h1>
          <p>{sous}</p>
        </div>
        {jm >= 0 && <span className={s.compteJ}><b>{jm || 'J'}</b><span>{jm ? `jour${jm > 1 ? 's' : ''}` : 'jour J'}</span></span>}
      </div>
      {faits.length > 0 && (
        <dl className={s.faitsN}>
          {faits.map(([cle, valeur]) => <div key={cle}><dt>{cle}</dt><dd>{valeur}</dd></div>)}
        </dl>
      )}
      {dessin && <div className={s.sil}><Silhouette hauteurs={dessin} w={390} h={60} /></div>}
    </>
  );
}

// La page d'une fiche seule (le visiteur, l'acheteur, un dossier sans date) : la fiche en trois modules, sous son bandeau.
export default function DossierCourse({ dossier, fiches, fiche, nutritionHref, profilHref, partager, effacerStrategie = null, avant = null, pied = null, retour = { href: '/app/courses', libelle: 'Tes courses' } }: {
  dossier: Dossier; fiches: FicheDeCourse[]; fiche: (slug: string) => string; nutritionHref: string | null;
  // Où faire un test (le profil de l'app gratuite) ; null pour qui n'a plus l'app gratuite (un acheteur).
  profilHref: string | null;
  partager: ReactNode; effacerStrategie?: ReactNode; avant?: ReactNode; pied?: ReactNode; retour?: { href: string; libelle: string };
}) {
  const r = dossier.reponse;
  const c = r.course;
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const jm = joursAvant(c.date, aujourdhui);
  const dessin = c.trace_ignoree ? null : silhouette(r.profil.points);
  // Ce que chaque module dit, replié. Ici la fiche se lit : la ligne « ce qui manque » vit sur la page de la course.
  const resumes = modulesDeLaCourse({ km: c.distance_km, dplus: c.dplus_m, resume: resumeDeLaFiche(dossier) })
    .map((m) => ({ ...m, manque: undefined }));
  const compte = compteDesModules(resumes);
  const contenus = {
    parcours: <ParcoursDeLaFiche dossier={dossier} />,
    effort: <EffortDeLaFiche dossier={dossier} profilHref={profilHref} />,
    nutrition: <NutritionDeLaFiche dossier={dossier} nutritionHref={nutritionHref} effacerStrategie={effacerStrategie} />,
  };
  const pictos = { parcours: 'fiche', effort: 'pouls', nutrition: 'nutrition' } as const;
  const titres = { parcours: 'Parcours', effort: 'Effort', nutrition: 'Nutrition' };
  return (
    <Page>
      <Bandeau retour={retour}>
        <TeteDeFiche surtitre="Ta fiche de course" nom={nomDeLaCourse(r)} sous={dateLongue(c.date, true)} jm={jm} dessin={dessin}
          faits={[['Distance', `${String(c.distance_km).replace('.', ',')} km`], ['Dénivelé +', `${Math.round(c.dplus_m)} m`], ['Temps visé', c.temps_cible]]} />
      </Bandeau>
      <Corps className={s.ficheCourse}>
        {avant}
        <div className={s.groupe}>
          <TitreSection titre="Sa fiche" droite={<span className={s.mq}>{compte.complete && <Ic p="coche" taille="xs" />}{compte.texte}</span>} />
          <Modules ouverts={['parcours']} modules={resumes.map((m) => ({
            ...m, ancre: ANCRES[m.cle], picto: pictos[m.cle], titre: titres[m.cle], contenu: contenus[m.cle],
          }))} />
        </div>
        <ALireAvant fiches={fiches} fiche={fiche} />
        {partager}
        {pied}
      </Corps>
    </Page>
  );
}
