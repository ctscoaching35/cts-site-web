import type { Metadata } from 'next';
import Link from 'next/link';
import { TesBadges } from '@/components/app/Badges';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import ACompleter from '@/components/app/ACompleter';
import { aCompleter } from '@/lib/app/aCompleter';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import { Carte, Surtitre } from '@/components/app/Ui';
import { contexte, initiales, lien, type Recherche } from '@/lib/app/contexte';
import { type CleTest } from '@/lib/app/plan';
import { allure, profilCoureur, testsProposes } from '@/lib/app/zones';
import { TableauZones } from '@/components/app/ZonesEtStyle';
import { mesBadges } from '@/lib/app/badgesNolio';
import { lignesDeLaCarte, lignesDuNiveau, lignesDuProfil, monProfilDEntrainement, niveauHabituelDuPlan, profilDuPlanAchete,
  profilPourLeQuestionnaire } from '@/lib/app/profilEntrainement';
import { niveauHabituelDeDemonstration, profilDEntrainementDeDemonstration } from '@/lib/app/demonstration';
import { donneesTableau } from '@/lib/app/tableauDuPlan';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { TitreSection } from '@/components/app/habillage/Briques';
import clsx from 'clsx';
import { CarteIdentite, Conseils } from '@/components/app/IdentiteCoureur';
import { Pastille, Photo } from '@/components/app/habillage/Pieces';
import s from '@/components/app/habillage/habillage.module.css';
import { Demonstration } from '@/components/app/EnTeteApp';
import { testsDeDemonstration } from '@/lib/app/demonstrationSaison';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';
import ProfilGratuit from '@/components/app/ProfilGratuit';
import ProfilTraileur from '@/components/app/ProfilTraileur';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';

export const metadata: Metadata = { title: 'Ton profil de coureur' };

// Mon profil de coureur (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, AP1, AP4 ; maquette validée par le coach le
// 19/10/2026) : ses trois repères, son style de coureur (la règle du calculateur « Ton profil de traileur », tirée du test
// de vitesse critique, et ce que sa préparation en fait), ses badges (BG1 à BG3), ses zones, ses tests. Un coaché lit les
// repères que son coach pose sur sa fiche (T8) ; un acheteur saisit les siens dans « Tes tests ».
// Revu après les audits du 05/11/2026 : Q3 (« Ton style de coureur », « Tes tests »), Q6-e et Q6-f (sans repère, sans
// accord : une phrase à la place de ce qui ne dit rien), C34, C36, C38, C39, C47.
// Retour du coach du 01/12/2026 : la même hiérarchie que la carte d'identité du compte gratuit (repères et style en tête,
// puis les zones) ; « Ta carte de coureur » et « Ton profil d'entraînement » ne font plus qu'une carte (rien n'est dit deux
// fois) ; les longs textes et les badges repliés ; sur ordinateur, l'identité à gauche, le reste à droite.
// Le corps des pages (docs/TRAME_VISUELLE.md, décisions du coach du 03/12/2026, « Tout A ») : des sections à tiret menthe, une photo de
// détail entre deux sections, des blocs sauge dans les cartes, une seule zone ambre. Tant qu'il manque une réponse, la page s'ouvre sur
// « Ton profil d'entraînement » (« À compléter », puis le formulaire) et la carte d'identité de coureur passe après ; tout rempli, l'ordre
// d'avant revient (la carte d'identité dans le bandeau, les zones et les tests, puis le profil d'entraînement).

const FICHES_TESTS: [string, string, string][] = [
  ['parole', 'Le test de la parole', 'test-parole'],
  ['vitesse_critique', 'La vitesse critique', 'vitesse-critique'],
  ['fc_seuil2', 'Ta FC au seuil 2', 'frequence-cardiaque'],
];

// Le profil d'un coaché inventé, pour la démonstration (?coache=1) : la plus longue sortie manque, pour montrer « À compléter ».
const PROFIL_TRAILEUR_DEMO: Record<string, string | string[]> = {
  cote_min: '12', critere_intensite: 'regulier', critere_denivele: 'parfois', jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'],
  jour_sl: 'dimanche', freq_hebdo: '4', volume_hebdo_actuel: '4h30', trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'fort',
};

export default async function MonProfil({ searchParams }: { searchParams: Recherche }) {
  // Les mots du questionnaire de la semaine : « Ta semaine prochaine » sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  // L'app gratuite (lot A1) : le profil sans plan, un visiteur (sans rien enregistrer) ou un compte gratuit (qui l'enregistre).
  const acces = await lireAcces();
  if (estGratuit(acces)) {
    let gardee = acces.cas === 'gratuit' && acces.compteId ? await profilDuCompteGratuit(acces.compteId) : null;
    const recherche = await searchParams;
    // La démonstration (développement seulement) : ?compte=1 montre la carte d'un profil inventé, après les tests.
    if (!supabaseConfigure() && demonstrationOuverte() && (recherche.compte === '1' || recherche.coache === '1')) {
      gardee = { tests: await testsDeDemonstration(), consentementFc: true, accordDonne: true, liste: false } as unknown as NonNullable<typeof gardee>;
    }
    // Un coaché (06/12/2026) : l'app gratuite, plus « Ton profil de traileur » sous ses tests. En démonstration : ?coache=1.
    const coacheEnDemo = !supabaseConfigure() && demonstrationOuverte() && recherche.coache === '1';
    let apres = null;
    if (acces.coache || coacheEnDemo) {
      const sien = coacheEnDemo ? PROFIL_TRAILEUR_DEMO : await monProfilDEntrainement().catch(() => null) ?? {};
      apres = <ProfilTraileur profil={sien} pointDuDimanche={v9} manquants={aCompleter(sien, true).map((e) => e.cle)} />;
    }
    return (
      <ProfilGratuit compte={acces.cas === 'gratuit' || coacheEnDemo} gardee={gardee ? { tests: gardee.tests } : null} email={acces.email}
        consentementDonne={Boolean(gardee?.accordDonne)} ouvrirTest={recherche.test === '1'} planOuvert={await planOuvert()} apres={apres} />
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
  // Ce que vaut chaque test, d'après les repères connus.
  const valeurDuTest: Record<string, string | null> = {
    parole: profil.fc_seuil1 !== null ? `${profil.fc_seuil1} bpm` : null,
    vitesse_critique: profil.vc_ms !== null ? `${allure(profil.vc_ms)} /km` : null,
    fc_seuil2: profil.fc_seuil2 !== null ? `${profil.fc_seuil2} bpm` : null,
  };
  // Ce qu'il a rempli : un coaché, tout son profil (lignesDuProfil ; plus de niveau depuis le 02/12/2026) ; un acheteur, les
  // réponses de son questionnaire. Puis ce qui se mesure, en lecture seule.
  const vide = Boolean(entrainement && Object.keys(entrainement).length === 0);
  // « À compléter » (étape 7 du dossier unique, 02/12/2026) : ce que le moteur attend et qui manque, pour un coaché seulement (jamais un
  // acheteur, jamais le gratuit, qui sort plus haut) ; son formulaire s'ouvre alors, pour que chaque lien mène à son champ.
  const manquants = aCompleter(entrainement, ctx.coache && entrainement !== null);
  const incomplet = manquants.length > 0;
  const rempliLignes = entrainement ? (vide ? [] : lignesDuProfil(entrainement)) : carte;
  const lignesDeLEntrainement = (lignesAffichees: [string, string][]) => (
    <dl className={clsx(s.blocSauge, '!py-1')}>
      {lignesAffichees.map(([cle, valeur]) => (
        <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2.5 border-b last:border-b-0 border-sauge text-t-detail text-indigo">
          <dt className="font-semibold text-gris">{cle}</dt><dd>{valeur}</dd>
        </div>
      ))}
    </dl>
  );
  const carteEntrainement = (entrainement || rempliLignes.length > 0 || mesures.length > 0) && (
    <Carte id="profil-entrainement" className="space-y-2.5 scroll-mt-20">
      {/* Le titre est celui de la section (ou du bandeau, tant qu'il manque une réponse) : la carte ne le redit pas. */}
      {rempliLignes.length > 0 && lignesDeLEntrainement(rempliLignes)}
      {mesures.length > 0 && lignesDeLEntrainement(mesures)}
      {/* Tant qu'il manque une réponse, le formulaire est là, ouvert, sans repli : chaque lien de « À compléter » mène à son champ. */}
      {entrainement && incomplet && (
        <ProfilAthlete profil={entrainement} pourMoi pointDuDimanche={v9} manquants={manquants.map((m) => m.cle)} />
      )}
      {entrainement && !incomplet && (
        <details className="group">
          <summary className="cursor-pointer min-h-11 flex items-center text-t-detail font-bold text-teal">{'Modifier mon profil'}</summary>
          <p className="pb-2 text-t-note leading-relaxed text-gris">
            {ctx.aLaMain
              // C47 : Validé par le coach le 05/11/2026 (1A).
              ? 'Il sert à tes prochains objectifs ; ton coach en tient compte pour ta semaine suivante.'
              : 'Il sert à tes prochains objectifs.'}
          </p>
          <div className="pt-2"><ProfilAthlete profil={entrainement} pourMoi pointDuDimanche={v9} manquants={[]} /></div>
        </details>
      )}
    </Carte>
  );
  // C39 : les trois repères alignés ; C36 : un repère « à tester » ouvre son test.
  const identite = (niveau: 'h1' | 'h2') => (
    <CarteIdentite profil={profil} saisie={saisie} v1={v9 ? (ctx.coache && !ctx.aLaMain ? 'ecrite' : 'sans') : null} niveau={niveau}
      phrase={`Tes repères, tirés de tes tests. Ils règlent les cibles de tes séances${d.ecrit ? ' et tes zones dans Nolio' : ''}.`} />
  );
  const compte = <Pastille href={lien('/app/compte', ctx)} initiales={initiales(ctx.plan.athlete.nom)} />;
  // La photo de détail, entre deux sections (la même que sur l'accueil du visiteur).
  const photo = <Photo fichier="chaussures" detail alt="Deux paires de chaussures de trail sur des pavés" />;
  const cartesTests = (
    <>
      <Conseils profil={profil} v1={v9 ? (ctx.coache && !ctx.aLaMain ? 'ecrite' : 'sans') : null} />

      {/* AT2 (décision coach du 04/11/2026) : les zones et les tests en haut, sous les repères. */}
      {zones && <TableauZones zones={zones} lignes={lignes} profil={profil} titre="Tes zones" saisie={saisie} />}

      <Carte className="space-y-1.5">
        <Surtitre>Tes tests</Surtitre>
        {/* Les tests que « Tes zones » propose, pas d'autres (sans « Tes zones », les fiches de la bibliothèque). */}
        <ul>
          {FICHES_TESTS.map(([cle, titre, fiche]) => (zones && !testsProposes(zones).includes(cle as CleTest) ? null : (
            <li key={cle}>
              <Link href={saisie ? `${saisie}#${cle}` : lien(`/app/bibliotheque/${fiche}`, ctx)}
                className="flex items-center justify-between gap-3 min-h-12 border-t border-sauge text-t-detail font-bold text-indigo hover:text-teal">
                <span>{titre}</span>
                <span className={valeurDuTest[cle] ? 'text-teal whitespace-nowrap' : 'text-ambre-texte whitespace-nowrap'}>
                  {valeurDuTest[cle] ?? 'à tester'}<span aria-hidden> ›</span>
                </span>
              </Link>
            </li>
          )))}
        </ul>
        <details className="border-t border-sauge">
          <summary className="cursor-pointer min-h-11 flex items-center text-t-detail font-bold text-teal">Comment ça marche</summary>
          <div className="space-y-2 pb-1">
            {/* C34 (audits du 05/11/2026) : « son résultat se lit dans Nolio » seulement avec l'accord de lecture ; sans lui,
                il l'entre ici. Validé par le coach le 05/11/2026 (1A ; la phrase sans accord). */}
            <p className="text-t-detail text-gris leading-relaxed">
              {d.ecrit && !ctx.aLaMain
                ? (d.accord || !saisie
                  ? (ctx.coache ? 'Quand un repère manque, je mets le test à la place d’une séance ; tu retrouves son résultat dans Nolio.'
                    : 'Quand un repère manque, un test remplace une séance ; son résultat est dans Nolio.')
                  : <>{ctx.coache ? 'Quand un repère manque, je mets le test à la place d’une séance ;' : 'Quand un repère manque, un test remplace une séance ;'}{' '}
                    <Link href={saisie} className="font-bold text-teal whitespace-nowrap">entre ton résultat ici ›</Link></>)
                : 'Trois tests de terrain donnent tes repères : leur protocole, ce qu’ils changent et leurs limites.'}
            </p>
            {ctx.coache && saisie && <p className="text-xs text-gris">{ctx.aLaMain
              // C47 : à la main ou sans objectif, aucune semaine ne s'écrit le dimanche. Validé par le coach le 05/11/2026 (1A).
              ? 'Tu as refait un test de ton côté ? Entre-le ici. Tes zones changent tout de suite, je le vois sur ta fiche et j’en tiens compte pour ta semaine suivante.'
              : 'Tu as refait un test de ton côté ? Entre-le ici. Tes zones changent tout de suite, tes séances à partir de la semaine que je te prépare dimanche, et je le vois sur ta fiche.'}</p>}
          </div>
        </details>
      </Carte>
    </>
  );
  const titreTests = <TitreSection titre={zones ? 'Tes zones et tes tests' : 'Tes tests'} />;
  // Ses badges (BG1 à BG3, maquette validée par le coach le 20/10/2026).
  const badgesCarte = (
    <TesBadges etat={badges.etat} accord={badges.accord} aujourdhui={ctx.jour} donnerAccord={ctx.coache ? null : `${lien('/app/compte', ctx)}#accord`} coache={ctx.coache} />
  );
  // Tant qu'il manque une réponse (un coaché seulement) : « À compléter » et le profil d'entraînement d'abord, la carte d'identité après.
  if (incomplet) {
    return (
      <Page className={s.profilACompleter}>
        <Bandeau accueil={lien('/app', ctx)} droite={compte}>
          <Titre surtitre="Ton profil" titre="Ton profil d’entraînement">
            <p>Ce dont ta préparation a besoin : tes deux critères, ta côte et ta semaine habituelle. Tu peux le modifier quand tu veux.</p>
          </Titre>
        </Bandeau>
        {ctx.demonstration && <Demonstration ctx={ctx} />}
        <Corps>
          <ACompleter elements={manquants} />
          {carteEntrainement}
          {photo}
          {titreTests}
          <div className={clsx(s.identiteCarte, s.contours)}>{identite('h2')}</div>
          {cartesTests}
          {badgesCarte}
        </Corps>
      </Page>
    );
  }
  return (
    <Page className={s.profilCote}>
      <Bandeau accueil={lien('/app', ctx)} droite={compte}>
        {identite('h1')}
      </Bandeau>
      {ctx.demonstration && <Demonstration ctx={ctx} />}
      <Corps>
        {titreTests}
        {cartesTests}
        {carteEntrainement && (
          <>
            {photo}
            <TitreSection titre={entrainement ? 'Ton profil d’entraînement' : 'Ta carte de coureur'} />
            {carteEntrainement}
          </>
        )}
        {badgesCarte}
      </Corps>
    </Page>
  );
}
