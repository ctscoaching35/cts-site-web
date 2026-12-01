import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import { TesBadges } from '@/components/app/Badges';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import { Carte, Surtitre } from '@/components/app/Ui';
import { contexte, initiales, lien, type Recherche } from '@/lib/app/contexte';
import { type CleTest } from '@/lib/app/plan';
import { allure, profilCoureur, testsProposes } from '@/lib/app/zones';
import { StyleCoureur, TableauZones } from '@/components/app/ZonesEtStyle';
import { mesBadges } from '@/lib/app/badgesNolio';
import { lignesDeLaCarte, lignesDuNiveau, lignesDuProfil, monProfilDEntrainement, niveauHabituelDuPlan, profilDuPlanAchete,
  profilPourLeQuestionnaire } from '@/lib/app/profilEntrainement';
import { niveauHabituelDeDemonstration, profilDEntrainementDeDemonstration } from '@/lib/app/demonstration';
import { donneesTableau } from '@/lib/app/tableauDuPlan';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Pastille } from '@/components/app/habillage/Pieces';
import s from '@/components/app/habillage/habillage.module.css';
import { Demonstration } from '@/components/app/EnTeteApp';
import { testsDeDemonstration } from '@/lib/app/demonstrationSaison';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';
import ProfilGratuit from '@/components/app/ProfilGratuit';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';

export const metadata: Metadata = { title: 'Ton profil de coureur' };

// Mon profil de coureur (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, AP1, AP4 ; maquette validée par le coach le
// 19/10/2026) : ses trois repères, son style de coureur (la règle du calculateur « Ton profil de traileur », tirée du test
// de vitesse critique, et ce que sa préparation en fait), ses badges (BG1 à BG3), ses zones, ses tests. Un coaché lit les
// repères que son coach pose sur sa fiche (T8) ; un acheteur saisit les siens dans « Tes tests ».
// Revu après les audits du 05/11/2026 : Q3 (« Ton style de coureur », « Tes tests »), Q6-e et Q6-f (sans repère, sans
// accord : une phrase à la place de ce qui ne dit rien), C34, C36, C38, C39, C47.

const FICHES_TESTS: [string, string, string][] = [
  ['parole', 'Le test de la parole', 'test-parole'],
  ['vitesse_critique', 'La vitesse critique', 'vitesse-critique'],
  ['fc_seuil2', 'Ta FC au seuil 2', 'frequence-cardiaque'],
];

export default async function MonProfil({ searchParams }: { searchParams: Recherche }) {
  // Les mots du questionnaire de la semaine : « Ta semaine prochaine » sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  // L'app gratuite (lot A1) : le profil sans plan, un visiteur (sans rien enregistrer) ou un compte gratuit (qui l'enregistre).
  const acces = await lireAcces();
  if (estGratuit(acces)) {
    let gardee = acces.cas === 'gratuit' && acces.compteId ? await profilDuCompteGratuit(acces.compteId) : null;
    const recherche = await searchParams;
    // La démonstration (développement seulement) : ?compte=1 montre la carte d'un profil inventé, après les tests.
    if (!supabaseConfigure() && demonstrationOuverte() && recherche.compte === '1') {
      gardee = { tests: await testsDeDemonstration(), consentementFc: true, liste: false } as unknown as NonNullable<typeof gardee>;
    }
    return (
      <ProfilGratuit compte={acces.cas === 'gratuit'} gardee={gardee ? { tests: gardee.tests } : null} email={acces.email}
        consentementDonne={Boolean(gardee?.consentementFc)} ouvrirTest={recherche.test === '1'} planOuvert={await planOuvert()} />
    );
  }
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const { plan, profil } = ctx;
  const d = await donneesTableau(ctx);
  const badges = await mesBadges(ctx);
  // Un coaché voit et modifie son profil d'entraînement (décision coach du 20/10/2026).
  // En démonstration, celui du plan affiché (avant : 5 séances sur un plan qui en a 7) ; ?profil=vide, pas encore rempli.
  const entrainement = !ctx.coache ? null : ctx.demonstration ? await profilDEntrainementDeDemonstration(ctx)
    : await monProfilDEntrainement().catch(() => null);
  // Ta carte de coureur : un coaché, son profil d'entraînement ; un acheteur, les réponses du questionnaire de son plan.
  // Ce qui se mesure : son volume habituel et sa plus longue sortie récente, du niveau habituel lu dans Nolio par le moteur
  // à la dernière semaine écrite (réponse du coach du 12/11/2026, une lecture de plus), puis son point fort, du test de
  // vitesse critique ; une donnée absente n'a pas de ligne.
  const rempli = ctx.coache ? entrainement
    : ctx.demonstration ? profilPourLeQuestionnaire(await profilDEntrainementDeDemonstration(ctx))
    : ctx.cle ? await profilDuPlanAchete(ctx.cle).catch(() => null) : null;
  const carte = lignesDeLaCarte(rempli);
  const mesures = [...lignesDuNiveau(ctx.demonstration ? await niveauHabituelDeDemonstration(ctx)
    : ctx.cle ? await niveauHabituelDuPlan(ctx.cle).catch(() => null) : null)];
  const coureur = profilCoureur(profil);
  const pointFort = coureur ? `${coureur.coefficient < 0.9 ? 'La vitesse' : 'L’endurance'} · ${coureur.nom.toLowerCase()}, d’après ton test`
    : null;
  if (pointFort) mesures.push(['Ton point fort', pointFort]);
  const zones = plan.zones;
  const lignes = plan.mode_emploi.effort.zones.slice(1);
  // Ses repères se saisissent dans « Tes tests » ; ceux d'un coaché vont sur sa fiche (décision coach du 20/10/2026).
  const saisie = zones ? lien('/app/plan/zones', ctx) : null;
  // [titre, valeur, unité, le test qui le donne, son ancre dans « Tes tests »] ; C36 : une tuile « à tester » ouvre son test.
  const reperes: [string, string | null, string, string, CleTest][] = [
    ['Seuil 1', profil.fc_seuil1 !== null ? String(profil.fc_seuil1) : null, 'bpm', 'Le test de la parole', 'parole'],
    ['Vitesse critique', profil.vc_ms !== null ? allure(profil.vc_ms) : null, 'min/km', 'Ton seuil 2 en allure', 'vitesse_critique'],
    ['Seuil 2', profil.fc_seuil2 !== null ? String(profil.fc_seuil2) : null, 'bpm', 'Mesurée en séance', 'fc_seuil2'],
  ];
  return (
    <Page>
      <Bandeau accueil={lien('/app', ctx)} droite={<Pastille href={lien('/app/compte', ctx)} initiales={initiales(ctx.plan.athlete.nom)} />}>
        <Titre titre="Ton profil de coureur">
          <p>Tes repères, tirés de tes tests. Ils règlent les cibles de tes séances{d.ecrit ? ' et tes zones dans Nolio' : ''}.</p>
        </Titre>
        {/* C39 : les trois repères alignés ; C36 : un repère « à tester » ouvre son test. */}
        <section className={s.styleC} aria-label="Tes repères">
          <div className={s.reperes}>
            {reperes.map(([titre, valeur, unite, test, cle]) => {
              const contenu = (
                <>
                  <span>{titre}</span>
                  <b>{valeur ?? 'à tester'}</b>
                  <small>{valeur ? `${unite} · ${test.charAt(0).toLowerCase()}${test.slice(1)}` : `${test} ›`}</small>
                </>
              );
              const cadre = valeur ? s.repere : `${s.repere} ${s.am}`;
              return valeur || !saisie ? <div key={titre} className={cadre}>{contenu}</div>
                : <Link key={titre} href={`${saisie}#${cle}`} className={cadre}>{contenu}</Link>;
            })}
          </div>
        </section>
      </Bandeau>
      {ctx.demonstration && <Demonstration ctx={ctx} />}
      <Corps>
        {/* Ta carte de coureur (lot 2, décision A du coach du 12/11/2026) : en tête, la même pour un acheteur et un coaché ;
            ce qu'il a rempli (« Modifier › » ouvre le formulaire de « Ton profil d'entraînement », plus bas, qu'un coaché
            seul a), puis ce qui se mesure, en lecture seule, s'il existe : son volume habituel et sa plus longue sortie récente
            (le niveau habituel lu dans Nolio), son point fort (le test de vitesse critique). Les cartes détaillées restent
            dessous. */}
        {(carte.length > 0 || mesures.length > 0) && (
          <Carte className="space-y-1">
            <Surtitre>Ta carte de coureur</Surtitre>
            {carte.length > 0 && (
              <dl className="pt-1">
                {carte.map(([cle, valeur]) => (
                  <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2.5 border-b last:border-b-0 border-indigo/[0.06] text-[0.84rem] text-indigo">
                    <dt className="font-semibold text-[#5E5C78]">{cle}</dt><dd>{valeur}</dd>
                  </div>
                ))}
              </dl>
            )}
            {entrainement && carte.length > 0 && (
              <Link href="#profil-entrainement" className="flex items-center min-h-11 text-[0.8125rem] font-bold text-teal">Modifier ›</Link>
            )}
            {mesures.length > 0 && (
              <dl className={clsx(carte.length > 0 && 'border-t border-indigo/[0.06]')}>
                {mesures.map(([cle, valeur]) => (
                  <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2.5 border-b last:border-b-0 border-indigo/[0.06] text-[0.84rem] text-indigo">
                    <dt className="font-semibold text-[#5E5C78]">{cle}</dt><dd>{valeur}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Carte>
        )}

        {/* AT2 (décision coach du 04/11/2026) : les zones et les tests en haut, sous les repères ; avant, vers 2 500 px,
            sous les badges. */}
        {zones && <TableauZones zones={zones} lignes={lignes} profil={profil} titre="Tes zones" saisie={saisie} />}

        <Carte className="space-y-2.5">
          <Surtitre>Tes tests</Surtitre>
          {/* C34 (audits du 05/11/2026) : « son résultat se lit dans Nolio » seulement avec l'accord de lecture ; sans lui,
              il l'entre ici. Validé par le coach le 05/11/2026 (1A ; la phrase sans accord). */}
          <p className="text-[0.8125rem] text-[#4A4866] leading-relaxed">
            {d.ecrit && !ctx.aLaMain
              ? (d.accord || !saisie
                ? (ctx.coache ? 'Quand un repère manque, je mets le test à la place d’une séance ; tu retrouves son résultat dans Nolio.'
                  : 'Quand un repère manque, un test remplace une séance ; son résultat est dans Nolio.')
                : <>{ctx.coache ? 'Quand un repère manque, je mets le test à la place d’une séance ;' : 'Quand un repère manque, un test remplace une séance ;'}{' '}
                  <Link href={saisie} className="font-bold text-teal whitespace-nowrap">entre ton résultat ici ›</Link></>)
              : 'Trois tests de terrain donnent tes repères : leur protocole, ce qu’ils changent et leurs limites.'}
          </p>
          {/* Les tests que « Tes zones » propose, pas d'autres (sans « Tes zones », les fiches de la bibliothèque). */}
          <ul>
            {FICHES_TESTS.map(([cle, titre, fiche]) => (zones && !testsProposes(zones).includes(cle as CleTest) ? null : (
              <li key={cle}>
                <Link href={saisie ? `${saisie}#${cle}` : lien(`/app/bibliotheque/${fiche}`, ctx)}
                  className="flex items-center justify-between min-h-11 border-t border-indigo/[0.06] text-[0.8125rem] font-bold text-teal">
                  <span>{titre}</span><span aria-hidden>›</span>
                </Link>
              </li>
            )))}
          </ul>
          {ctx.coache && saisie && <p className="text-xs text-[#5E5C78]">{ctx.aLaMain
            // C47 : à la main ou sans objectif, aucune semaine ne s'écrit le dimanche. Validé par le coach le 05/11/2026 (1A).
            ? 'Tu as refait un test de ton côté ? Entre-le ici. Tes zones changent tout de suite, je le vois sur ta fiche et j’en tiens compte pour ta semaine suivante.'
            : 'Tu as refait un test de ton côté ? Entre-le ici. Tes zones changent tout de suite, tes séances à partir de la semaine que je te prépare dimanche, et je le vois sur ta fiche.'}</p>}
        </Carte>
        <StyleCoureur profil={profil} titre="Ton style de coureur" v1={v9 ? (ctx.coache && !ctx.aLaMain ? 'ecrite' : 'sans') : null} />

        {entrainement && (
          <Carte id="profil-entrainement" className="space-y-1 scroll-mt-20">
            <Surtitre>Ton profil d’entraînement</Surtitre>
            {/* Rempli d'abord, avant le premier objectif (décision coach du 23/10/2026) : vide, son formulaire ouvert. */}
            {Object.keys(entrainement).length === 0 ? (
              <p className="pt-1 text-[0.8125rem] leading-relaxed text-[#4A4866]">
                À remplir une fois, avant ta première course : ton niveau et ta semaine habituelle. Tes objectifs ne
                demanderont ensuite que ta course et ta charge du moment.
              </p>
            ) : (
              <>
                <dl className="pt-1">
                  {lignesDuProfil(entrainement).map(([cle, valeur]) => (
                    <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2.5 border-b last:border-b-0 border-indigo/[0.06] text-[0.84rem] text-indigo">
                      <dt className="font-semibold text-[#5E5C78]">{cle}</dt><dd>{valeur}</dd>
                    </div>
                  ))}
                </dl>
                <p className="pt-1 text-[0.72rem] leading-relaxed text-[#5E5C78]">
                  {ctx.aLaMain
                    // C47 : Validé par le coach le 05/11/2026 (1A).
                    ? 'Il sert à tes prochains objectifs ; ton coach en tient compte pour ta semaine suivante.'
                    : motsDuQuestionnaire('profilAcheteur', v9)}
                </p>
              </>
            )}
            <details className="pt-2" open={Object.keys(entrainement).length === 0}>
              <summary className="cursor-pointer min-h-11 flex items-center text-[0.8125rem] font-bold text-teal">{Object.keys(entrainement).length === 0 ? 'Remplir mon profil' : 'Modifier mon profil'}</summary>
              <div className="pt-2"><ProfilAthlete profil={entrainement} pourMoi pointDuDimanche={v9} /></div>
            </details>
          </Carte>
        )}

        {/* Ses badges (BG1 à BG3, maquette validée par le coach le 20/10/2026). */}
        <TesBadges etat={badges.etat} accord={badges.accord} aujourdhui={ctx.jour} donnerAccord={ctx.coache ? null : `${lien('/app/compte', ctx)}#accord`} coache={ctx.coache} />
      </Corps>
    </Page>
  );
}
