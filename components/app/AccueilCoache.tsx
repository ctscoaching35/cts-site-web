import Link from 'next/link';
import clsx from 'clsx';
import { CarteProchainObjectif, CarteUneSeuleChose, ApresTaCourse, ProchainObjectif, demandeEnAttente, lundiApres } from './AccueilAthlete';
import { Demonstration } from './EnTeteApp';
import PourBienDemarrer from './PourBienDemarrer';
import { CarteSaison } from './SaisonDeFond';
import { CarteTestVitesseCritique } from './TableauDeBord';
import { Carte, LIEN } from './Ui';
import s from './habillage/habillage.module.css';
import { Frise, Ic, LogoPuce, Pastille, PastilleEtat, Silhouette } from './habillage/Pieces';
import type { Acces } from '@/lib/app/acces';
import { initiales, lien, prenom, recuperationDuCoache, type Contexte } from '@/lib/app/contexte';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { dateLongue, joursEntre, slugFiche } from '@/lib/app/plan';
import { monProfilDEntrainement } from '@/lib/app/profilEntrainement';
import { aVenir, courues, formate, frise, joursAvant, mesure, prochaine, prochainePrincipale, texteOuverture, type Course } from '@/lib/app/saison';
import { saisonDuCoache } from '@/lib/app/saisonDonnees';
import { fichesDeLaSemaine } from '@/lib/app/tableau';
import { donneesTableau, testVcNonRepropose } from '@/lib/app/tableauDuPlan';

// L'ACCUEIL DU COACHÉ (lot 1 : maquette validée par le coach le 30/11/2026, écran B) : sa prochaine course et son J-, son
// objectif principal, ses courses, Nolio, son profil, la fiche de la semaine. Ce que la maquette ne montre pas mais qui
// demande une action ou protège reste : « Pour bien démarrer » (invitation Nolio, accord, profil), l'accord manquant, la
// récupération, la demande d'objectif, la semaine de course, le questionnaire de la semaine, les alertes.
// Masqués, pas supprimés (AccueilAthlete.tsx) : la montagne, les badges, la semaine dans l'app, les graphiques.
// Pas de bouton « Ouvrir Nolio » : aucune adresse n'ouvre l'appli (audit du 05/11/2026, C9).
export default async function AccueilCoache({ ctx, demarrage, demande, mode, aVenirSurSonCompte }: {
  ctx: Contexte; demarrage: boolean; demande: boolean; mode: Acces['mode']; aVenirSurSonCompte: () => Promise<boolean>;
}) {
  const { plan, jour } = ctx;
  const v9 = await moteurEstV9().catch(() => false);
  const profil = ctx.demo ? !ctx.demo.profilVide : !demarrage
    || Object.keys((await monProfilDEntrainement().catch(() => null)) ?? { inconnu: true }).length > 0;
  const [d, recup] = await Promise.all([donneesTableau(ctx), recuperationDuCoache(ctx).catch(() => null)]);
  const { courses } = await saisonDuCoache(ctx, d, mode);
  const attente = await demandeEnAttente(ctx, demande);
  // Un objectif à venir : celui affiché, s'il n'est pas passé ; sinon un autre sur son compte.
  const objectifAffiche = !ctx.sansObjectif && (plan.fond ? true : plan.course.date >= jour);
  const aUnObjectif = objectifAffiche || (!ctx.sansObjectif && !ctx.demonstration && await aVenirSurSonCompte());
  // Après une course, l'objectif suivant déjà là (comme avant le lot 1).
  const suivantAffiche = Boolean(recup && !ctx.sansObjectif && !plan.fond && plan.course.date > recup.date);
  const nom = prenom(plan.athlete.nom);
  const suite = prochaine(courses, jour);
  const principale = prochainePrincipale(courses, jour);
  const restants = ctx.sansObjectif || plan.fond ? null : joursEntre(jour, plan.course.date);
  const compte = lien('/app/compte', ctx);
  const calendrier = lien('/app/courses', ctx);
  const fiches = ctx.sansObjectif ? [] : fichesDeLaSemaine(d.fiches, jour);
  const vcNonRepropose = !ctx.sansObjectif && objectifAffiche && await testVcNonRepropose(ctx).catch(() => false);
  const lienProfil = `${lien('/app/profil', ctx)}#profil-entrainement`;

  return (
    <>
      {ctx.demonstration && demonstrationOuverte() && <Demonstration ctx={ctx} />}
      <main className={s.racine}>
        <div className={clsx(s.bandeau, s.coache, s.contours)}>
          <div className={s.heroTop}>
            <LogoPuce href={lien('/app', ctx)} />
            <Pastille href={compte} initiales={initiales(plan.athlete.nom)} />
          </div>
          <div className={s.heroTxt}>
            <span className={s.eyebrow}>{dateLongue(jour)}</span>
            <h1>{nom ? `Bonjour ${nom}` : 'Bonjour'}</h1>
          </div>
          {suite && <div className={s.zonePro}><ProchaineCourse c={suite} jour={jour} href={calendrier} /></div>}
        </div>

        <div className={s.corps}>
          {demarrage && (
            <PourBienDemarrer acheteur={false} nolio="coache" accord={d.accord} questionnaire={d.ecrit && !ctx.aLaMain} installer={`${compte}#installer`}
              profil={profil} lienProfil={lienProfil} demonstration={ctx.demonstration} adapte={!ctx.aLaMain}
              planId={ctx.sansObjectif ? 'sans-objectif' : ctx.cle} pointDuDimanche={v9} />
          )}
          {/* Sans l'accord de lecture, il reste demandé même « Pour bien démarrer » masquée. */}
          {!d.accord && !demarrage && (
            <Carte className="space-y-1">
              <p className="text-[0.9375rem] font-bold text-indigo">Donne ton accord à ton coach</p>
              <p className="text-[0.875rem] text-[#4A4866] leading-relaxed">Réponds « oui » à son message dans Nolio : tes séances faites, ton RPE et ton Hooper remontent alors dans l’app.</p>
              <Link href={`${compte}#accord`} className={LIEN}>Voir mon accord ›</Link>
            </Carte>
          )}
          {recup && (
            <ApresTaCourse nom={recup.course} recup={recup} ctx={ctx}>
              {suivantAffiche
                ? <p className="text-[0.875rem] font-semibold text-indigo">Ton prochain objectif démarre le {dateLongue(lundiApres(recup.jusqua))}.</p>
                : <ProchainObjectif ctx={ctx} attente={attente} />}
            </ApresTaCourse>
          )}
          {(recup ? suivantAffiche && attente : attente || !aUnObjectif) && <CarteProchainObjectif ctx={ctx} attente={attente} />}

          {restants !== null && restants >= 0 && restants <= 7 && (
            <Link href={`${lien('/app/plan/course', ctx)}#jour-j`} className="block bg-teal text-white rounded-[20px] p-[18px]">
              <span className="block text-[0.6875rem] font-bold tracking-[0.14em] uppercase text-white/80 mb-1">Semaine de course</span>
              <span className="font-bold text-lg">{plan.jour_j.titre} ›</span>
            </Link>
          )}
          {!ctx.sansObjectif && plan.fond && <CarteSaison plan={plan} ligne={null} jour={jour} href={lien('/app/plan', ctx)} reprise={false} />}

          {principale && principale.cle !== suite?.cle && <Objectif c={principale} jour={jour} href={calendrier} />}

          <Link href={calendrier} className={clsx(s.carteSaison, s.press)}>
            <span className={s.pied}>
              <span className={s.rond}><Ic p="agenda" taille="m" /></span>
              <span className={s.txt}><b>Tes courses</b><span>{aVenir(courses, jour).length} à venir, {courues(courses, jour).length} {courues(courses, jour).length > 1 ? 'courues' : 'courue'} cette saison.</span></span>
              <Ic p="chevron" />
            </span>
            <Frise mois={frise(courses, jour)} />
          </Link>

          <div className={s.nolio}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/detail-nolio.jpg" alt="" width={900} height={600} />
            <b>Tes séances sont dans Nolio</b>
            <span>Ta semaine t’y attend, avec le détail de chaque séance.</span>
          </div>

          {!ctx.aLaMain && objectifAffiche && <CarteUneSeuleChose pointDuDimanche={v9} coache />}
          {vcNonRepropose && <CarteTestVitesseCritique saisie={plan.zones ? `${lien('/app/plan/zones', ctx)}#vitesse_critique` : null} />}

          <Link href={lien('/app/profil', ctx)} className={clsx(s.rang, s.press)}>
            <span className={clsx(s.rond, s.v)}><Ic p="test" taille="m" /></span>
            <span className={s.txt}><b>Ton profil</b><span>Tes tests, tes zones et ton style de coureur.</span></span>
            <Ic p="chevron" />
          </Link>

          {fiches.map((f) => (
            <Link key={f.cle} className={clsx(s.rang, s.press)}
              href={f.cle === 'course' ? lien('/app/plan/course', ctx) : lien(`/app/bibliotheque/${f.url ? slugFiche(f.url) : f.cle}`, ctx)}>
              <span className={clsx(s.rond, s.m)}><Ic p="livre" taille="m" /></span>
              <span className={s.txt}><span className={s.eyebrow}>La fiche de la semaine</span><b>{f.titre}</b><span>{f.pourquoi}</span></span>
              <Ic p="chevron" />
            </Link>
          ))}

          {aUnObjectif && !attente && !recup && (
            <Link href={lien('/app/objectif/nouveau', ctx)} className={clsx(s.rang, s.press)}>
              <span className={s.rond}><Ic p="objectif" taille="m" /></span>
              <span className={s.txt}><b>Proposer un objectif</b><span>Un objectif en vue ? Propose-le à ton coach.</span></span>
              <Ic p="chevron" />
            </Link>
          )}
        </div>
      </main>
    </>
  );
}

function ProchaineCourse({ c, jour, href }: { c: Course; jour: string; href: string }) {
  const j = joursAvant(c.date, jour);
  return (
    <Link href={href} className={clsx(s.prochaine, s.press)}>
      <span className={s.eyebrow}>Ta prochaine course</span>
      <span>
        <span className={s.h2}>{c.nom}</span>
        <span className={s.meta}>{formate(c.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {mesure(c)}</span>
        {c.etat && <PastilleEtat etat={c.etat} />}
      </span>
      <span className={s.compteJ}>{j ? <><b>{j}</b><span>{j > 1 ? 'jours' : 'jour'}</span></> : <span>Jour J</span>}</span>
      {c.profil && c.km && (
        <span className={s.proProfil}>
          <Silhouette hauteurs={c.profil} w={340} h={88} />
          <span className={s.axe}><span>Départ</span><span>{c.km.toLocaleString('fr-FR')} km</span></span>
        </span>
      )}
    </Link>
  );
}

function Objectif({ c, jour, href }: { c: Course; jour: string; href: string }) {
  const ouverture = texteOuverture(c);
  const j = joursAvant(c.date, jour);
  return (
    <Link href={href} className={clsx(s.objectif, s.press)}>
      <span className={s.haut}>
        <span className={s.blocDate}><b>{formate(c.date, { day: '2-digit' })}</b><span>{formate(c.date, { month: 'short' }).replace('.', '')}</span></span>
        <span className={s.txt}>
          <span className={s.eyebrow}>Ton objectif principal</span>
          <b>{c.nom}</b>
          <span>{formate(c.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {mesure(c)}</span>
        </span>
        <span className={s.jm}>{j ? `J-${j}` : 'Jour J'}</span>
      </span>
      {c.profil && <Silhouette hauteurs={c.profil} w={340} h={46} clair />}
      {ouverture && <span className={s.bas}><Ic p="agenda" /><span>Inscriptions : {ouverture}.</span></span>}
    </Link>
  );
}
