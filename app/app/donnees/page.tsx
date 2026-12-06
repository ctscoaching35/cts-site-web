import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { lireAcces } from '@/lib/app/acces';
import Link from 'next/link';
import { Demonstration } from '@/components/app/EnTeteApp';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Pastille } from '@/components/app/habillage/Pieces';
import s from '@/components/app/habillage/habillage.module.css';
import { GraphiqueCharge, GraphiqueHooper, GraphiqueVolume } from '@/components/app/Graphiques';
import SelecteurPlan from '@/components/app/SelecteurPlan';
import { Piliers } from '@/components/app/TableauDeBord';
import { Carte, LIEN } from '@/components/app/Ui';
import { TitreSection } from '@/components/app/habillage/Briques';
import { contexte, initiales, lien, type Recherche } from '@/lib/app/contexte';
import { moment } from '@/lib/app/plan';
import { barresDeVolume, jaugeDuPlan, pointsHooper } from '@/lib/app/tableau';
import { donneesTableau, saisonDuCoureur } from '@/lib/app/tableauDuPlan';

export const metadata: Metadata = { title: 'Tes données' };

// Mes données (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, AP1, AP3, T10 ; maquette validée par le coach le
// 19/10/2026) : la charge faite seule (RPE de séance × durée) et l'écart à sa moyenne sur 4 semaines (le trait de la
// moyenne retiré le 07/11/2026), le volume en heures fait
// contre prévu, le Hooper du dimanche et sa zone habituelle. Tout vient de la base, rangé chaque dimanche soir et refait
// chaque nuit avec les retours tardifs (décision coach du 20/10/2026). Un
// coaché les voit sur toute sa saison, d'un objectif à l'autre, ses courses en repère (décision coach du 20/10/2026).
// Q15 (décision coach du 05/11/2026 au soir, « A ») : les trois graphiques sur les mêmes semaines, les 10 dernières et la
// semaine en cours ; le volume garde en plus ses 3 semaines à venir.
export default async function MesDonnees({ searchParams }: { searchParams: Recherche }) {
  // Un coaché voit l'app gratuite (décision du coach du 06/12/2026) : l'ancien écran de préparation n'est plus atteignable ; il reste dans le code.
  const acces = await lireAcces();
  if (acces.coache && acces.cas === 'gratuit') redirect('/app');
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const d = await donneesTableau(ctx);
  // Un coaché : toute sa saison, d'un objectif à l'autre, ses courses en repère (décision coach du 20/10/2026).
  const saison = await saisonDuCoureur(ctx, d);
  // Programmé à la main (décision coach du 20/10/2026) : ses semaines lues dans Nolio, sans la trame du moteur.
  const trame = ctx.aLaMain ? [] : d.trame;
  const toutes = d.ecrit || saison.realises.length ? barresDeVolume(trame, saison.realises, ctx.jour, saison.courses) : [];
  const futur = toutes.findIndex((b) => b.moment === 'avenir');
  const barres = futur < 0 ? toutes : toutes.slice(0, futur + 3);
  // L'axe commun : les semaines faites et la semaine en cours du volume.
  const axe = barres.filter((b) => b.moment !== 'avenir').map((b) => b.lundi);
  const points = d.accord ? pointsHooper(trame, saison.realises, ctx.jour, saison.courses) : [];
  const rien = !saison.realises.length;
  // La charge et le Hooper demandent deux semaines lues : avant, leur cadre dit quand ils arrivent (retour du coach du
  // 20/10/2026 : « pas de graphique Hooper ? charge ? »).
  const dansAxe = new Set(axe);
  const chargePrete = saison.realises.filter((r) => r.rpe_lu && r.charge_faite > 0 && dansAxe.has(r.lundi)).length >= 2;
  const hooperPret = points.filter((p) => p.valeur !== null && dansAxe.has(p.lundi)).length >= 2;
  // C18 (audits du 05/11/2026) : sans accord, le renvoi à l'accord est un lien, pour un acheteur (celui d'un coaché se
  // donne dans Nolio).
  const accord = `${lien('/app/compte', ctx)}#accord`;
  // Les piliers (déplacés de l'accueil, maquette du 16/11/2026) : la même jauge que l'accueil ; pas avant le départ de la
  // préparation, ni pour un programme à la main.
  const piliers = !ctx.aLaMain && !ctx.sansObjectif && moment(ctx.plan, ctx.jour) !== 'avant'
    ? jaugeDuPlan(d.trame, d.realises, ctx.jour, ctx.coache ? d.debut ?? null : ctx.plan.course.rejoint?.lundi ?? null) : null;
  return (
    <Page>
      <Bandeau accueil={lien('/app', ctx)} droite={<Pastille href={lien('/app/compte', ctx)} initiales={initiales(ctx.plan.athlete.nom)} />}>
        <Titre surtitre="Ta préparation" titre="Tes données">
          {/* C40 : une seule phrase de mise à jour, et juste. Validé par le coach le 05/11/2026 (1A). */}
          <p>
            {d.accord ? (ctx.coache ? 'Je les prends dans Nolio avec ton accord : rangées chaque dimanche soir, complétées chaque nuit.'
                : 'Reprises de Nolio avec ton accord : rangées chaque dimanche soir, complétées chaque nuit.')
              : 'Tes séances faites ou manquées et leur durée : rangées chaque dimanche soir, complétées chaque nuit.'}
          </p>
        </Titre>
      </Bandeau>
      {ctx.demonstration && <Demonstration ctx={ctx} />}
      <Corps>
        <SelecteurPlan actif="donnees" ctx={ctx} />
        {rien && !d.accord && (
          <Carte className="text-sm text-gris leading-relaxed">
            {/* B5 (audit du 03/11/2026) : un coaché à la main ou sans objectif, sans accord, n'a rien qui arrive le dimanche. */}
            <p>{ctx.coache && (ctx.aLaMain || ctx.sansObjectif)
              ? 'Tes données arrivent avec ton accord : réponds « oui » au message de ton coach dans Nolio, et ton volume, ta charge et ta forme s’affichent ici.'
              : 'Tes premières données arrivent le dimanche soir qui suit ta première semaine : ton volume, semaine après semaine.'}</p>
          </Carte>
        )}
        {/* Trame visuelle, famille 3 (03/12/2026) : chaque graphique sous son titre de section ; sur ordinateur, la charge et le volume à gauche, la forme du dimanche à droite. */}
        <div className={s.avecCote}>
        <div className={s.principal}>
        {/* Une semaine se dit par son lundi, pas par son numéro (décision coach du 19/10/2026). */}
        {d.accord && (chargePrete ? <GraphiqueCharge realises={saison.realises} courses={saison.courses} axe={axe} />
          // C40 : sans « le dimanche soir », qui contredisait la phrase de mise à jour. Validé par le coach le 05/11/2026 (1A).
          : <EnAttente titre="Ta charge d’entraînement" texte="Elle s’affiche après deux semaines faites : ton effort ressenti (RPE) multiplié par la durée de chaque séance, repris dans Nolio." />)}
        {barres.length > 0 ? <GraphiqueVolume barres={barres} />
          // C41 : la carte du volume dit quand elle arrive, comme les deux autres. Validé par le coach le 05/11/2026 (1A).
          : !(rien && !d.accord) && <EnAttente titre="Ton volume de course" texte="Il s’affiche après ta première semaine faite : tes heures de course, semaine après semaine, reprises dans Nolio." />}
        </div>
        <aside className={s.cote}>
        {d.accord && (hooperPret ? <GraphiqueHooper points={points} axe={axe} aLaMain={ctx.aLaMain} />
          : <EnAttente titre="Ta forme du dimanche (Hooper)" texte="Elle s’affiche après deux dimanches : ta fatigue, ton sommeil, ton stress et tes courbatures, à remplir le dimanche à 8 h dans Nolio." />)}
        {!d.accord && !rien && (
          <Carte className="space-y-1 text-t-detail text-gris leading-relaxed">
            <p>{ctx.coache ? 'Ta charge et ton Hooper s’affichent avec ton accord : je regarde alors dans Nolio ton effort ressenti et ton Hooper.' : 'Ta charge et ton Hooper s’affichent avec ton accord : l’app reprend alors dans Nolio ton effort ressenti et ton Hooper.'}</p>
            {!ctx.coache && <Link href={accord} className={LIEN}>Donner mon accord ›</Link>}
          </Carte>
        )}
        {piliers && <Piliers jauge={piliers} />}
        </aside>
        </div>
      </Corps>
    </Page>
  );
}

// Le cadre d'un graphique qui attend ses données : son titre, et quand il arrive.
function EnAttente({ titre, texte }: { titre: string; texte: string }) {
  return (
    <section className={s.groupe}>
    <TitreSection titre={titre} />
    <Carte className="space-y-2">
      <div className="h-16 rounded-champ border border-dashed border-bord-champ bg-sauge-clair flex items-end gap-1.5 px-3 pb-2" aria-hidden>
        {[30, 45, 38, 55, 48, 62].map((v, i) => <span key={i} className="flex-1 rounded-sm bg-sauge" style={{ height: `${v}%` }} />)}
      </div>
      <p className="text-xs text-gris leading-relaxed">{texte}</p>
    </Carte>
    </section>
  );
}
