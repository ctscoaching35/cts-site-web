import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import { redirect } from 'next/navigation';
import { Demonstration } from '@/components/app/EnTeteApp';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { BlocSauge, Carte, TitreSection } from '@/components/app/habillage/Briques';
import { Ic } from '@/components/app/habillage/Pieces';
import s from '@/components/app/habillage/habillage.module.css';
import { Avertissement } from '@/components/app/Texte';
import { Deconnexion, Suppression } from '@/components/app/BoutonsCompte';
import { ListeEmail, MaDemande } from '@/components/app/ReglagesGratuit';
import Installation from '@/components/app/Installation';
import { DonnerAccord, RetirerAccord } from '@/components/app/GestesEcriture';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { aUnPlanAchete } from '@/lib/app/planVenduCompte';
import { contexte, initiales, lien, type Recherche } from '@/lib/app/contexte';
import { ajouterJours, dateLongue } from '@/lib/app/plan';
import { clientServeur, clientService, supabaseConfigure } from '@/lib/app/supabase';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { coachConnecte } from '@/lib/app/nolio';
import { donneesTableau } from '@/lib/app/tableauDuPlan';
import { plansVisibles } from '@/lib/legal';
import { ECRIRE_A_CTS } from '@/lib/app/contact';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';

export const metadata: Metadata = { title: 'Compte' };

// L'adresse fictive de la démonstration : « clara@demonstration.test ».
const prenomDemo = (nom: string) => (nom.trim().split(/\s+/)[0] ?? 'athlete').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '') || 'athlete';

// Les coachs de CTS, ce qui se dit d'eux (faits publiables, prénoms à l'écrit).
const COACHS: Record<string, string> = {
  Romain: 'Kiné du sport, à Rennes.',
  Juliette: 'Kiné du sport, à Annecy.',
};

// L'acheteur d'un plan figé garde l'app gratuite (lib/app/planVenduCompte.ts) : son compte dit sa préparation, mène à sa
// page « Ton plan », ne lui propose pas le coaching, et la suppression lui dit ce qu'elle fait dans Nolio.
// Le compte (cadrage, 3.6 ; AP1 et maquette validée par le coach le 19/10/2026) : qui il est, son coach (un coaché),
// Nolio et ses données (l'accord de lecture, T5), l'app sur l'écran d'accueil, les documents, la déconnexion, la
// suppression ; l'avertissement santé, pour un acheteur seulement (décision coach du 19/10/2026).
export default async function Compte({ searchParams }: { searchParams: Recherche }) {
  // Les mots du questionnaire de la semaine : « Ta semaine prochaine » sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  // Un compte gratuit (lot A1) : son adresse, se déconnecter, tout effacer. Un visiteur n'a pas de compte : l'accueil.
  const acces = await lireAcces();
  // La démonstration (développement seulement) : ?compte=1 montre le compte gratuit, inventé.
  const demoGratuite = !supabaseConfigure() && demonstrationOuverte() && acces.cas === 'visiteur' && (await searchParams).compte === '1';
  if (acces.cas === 'visiteur' && !demoGratuite) redirect('/app');
  if (acces.cas === 'gratuit' || demoGratuite) {
    // Lot A2 : l'accord à la liste e-mail (sa date) et sa demande de coaching, lues avec SA session.
    const supabaseGratuit = demoGratuite ? null : await clientServeur();
    const { data: profilG } = supabaseGratuit ? await supabaseGratuit.from('profils_gratuits').select('liste_email_le').eq('compte_id', acces.compteId ?? '').maybeSingle()
      : { data: { liste_email_le: null } };
    const { data: demandeG } = supabaseGratuit ? await supabaseGratuit.from('demandes_coaching').select('envoyee_le').eq('compte_id', acces.compteId ?? '').maybeSingle()
      : { data: { envoyee_le: '2026-11-24' } };
    const email = demoGratuite ? 'alex@demonstration.test' : acces.email;
    const acheteur = !demoGratuite && !acces.coache && await aUnPlanAchete();
    return (
      <Page>
        <Bandeau droite={<CoinGratuit cas="gratuit" email={email} />}>
          <Titre titre="Ton compte" />
          <div className={s.kId}>
            <span className={s.av} aria-hidden="true">{(email ?? '').trim().charAt(0).toUpperCase() || 'CTS'}</span>
            <span className={s.txtId}>
              <span className={s.eyebrow}>Connecté avec</span>
              <b>{email || 'un compte sans adresse'}</b>
              <span className={s.etiq}>{acheteur ? 'PRÉPARATION CTS' : acces.coache ? 'Compte coaché' : 'Compte gratuit'}</span>
            </span>
          </div>
        </Bandeau>
        {/* Le corps des pages (trame, §5) : ce qui se règle à gauche, dans une carte en blocs sauge ; partir, dans la colonne de droite. */}
        <Corps className={s.avecCote}>
          <div className={s.principal}>
            {acheteur && (
              <nav className={clsx(s.liste, s.seule)} aria-label="Ta préparation">
                <Link href="/app/plan"><span><b>Ton plan</b><span>Ta préparation, semaine par semaine.</span></span><Ic p="chevron" /></Link>
              </nav>
            )}
            <TitreSection titre="Tes réglages" />
            <Carte>
              <ListeEmail inscrit={Boolean(profilG?.liste_email_le)} />
              {demandeG?.envoyee_le && <MaDemande envoyeeLe={dateLongue(String(demandeG.envoyee_le).slice(0, 10), true)} />}
            </Carte>
          </div>
          <div className={s.cote}>
            {/* Installer l'app (coach, 07/12/2026) : le bouton, ou le geste propre à l'appareil, aussi dans la nouvelle app. */}
            {/* Un coaché est déjà suivi (coach, 17/12/2026) : l'offre ne lui est plus montrée. */}
            {!acheteur && !acces.coache && (
              <>
                <TitreSection titre="Le coaching" />
                <nav className={clsx(s.liste, s.seule)} aria-label="Le coaching CTS">
                  <Link href="/app/le-coaching"><span><b>Le coaching CTS</b><span>Les coachs, le suivi, le prix.</span></span><Ic p="chevron" /></Link>
                </nav>
              </>
            )}
            <TitreSection titre="L’app" />
            <Installation titre="Installer l’app" />
            <TitreSection titre="Ta connexion" />
            <Carte><Deconnexion contour /></Carte>
            <Suppression acheteur={acheteur} />
          </div>
        </Corps>
      </Page>
    );
  }
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const d = await donneesTableau(ctx);
  const supabase = ctx.demonstration ? null : await clientServeur();
  // La démonstration : une adresse fictive, et l'accord de l'état simulé (avant : « Sans accord de lecture » à côté
  // d'une pastille verte, audit du 05/11/2026).
  const claims = supabase ? (await supabase.auth.getClaims()).data?.claims
    : ctx.demonstration ? { email: `${prenomDemo(ctx.plan.athlete.nom)}@demonstration.test` } : null;
  const { data: affiche } = ctx.demonstration
    ? { data: { parametres: {}, accord_lecture_le: d.accord ? ajouterJours(ctx.sansObjectif ? ctx.jour : ctx.plan.course.date_debut_plan, -7) : null } }
    : await clientService().from('plans').select('parametres, accord_lecture_le').eq('id', ctx.cle).maybeSingle();
  // Le coach d'un coaché : son prénom (son compte) et ce qui se dit de lui.
  let coach: { prenom: string; texte: string } | null = null;
  // La démonstration n'a pas de base (B10, audit du 03/11/2026 : la page plantait) : un coach d'exemple.
  if (ctx.coache && ctx.demonstration) coach = { prenom: 'Romain', texte: COACHS.Romain ?? 'Kiné du sport.' };
  else if (ctx.coache) {
    const service = clientService();
    const { data: c } = ctx.fiche ? { data: { coach_id: ctx.fiche.coach_id } }
      : await service.from('coaching').select('coach_id').eq('plan_id', ctx.cle).maybeSingle();
    const { data: compte } = c ? await service.from('comptes').select('nom').eq('id', c.coach_id).maybeSingle() : { data: null };
    const prenom = String(compte?.nom ?? '').trim().split(/\s+/)[0] || 'Ton coach';
    coach = { prenom, texte: COACHS[prenom] ?? 'Kiné du sport.' };
  }
  const estCoach = !ctx.demonstration && Boolean(await coachConnecte());
  // Les CGV ne couvrent pas le coaching individualisé (« accord séparé », article 2) : jamais pour un coaché.
  const cgv = !ctx.coache && (await plansVisibles());
  const nom = ctx.plan.athlete.nom;
  return (
    <Page>
      <Bandeau accueil={lien('/app', ctx)}>
        <Titre titre="Compte" />
        <div className={s.kId}>
          <span className={s.av} aria-hidden="true">{initiales(nom)}</span>
          <span className={s.txtId}>
            <b>{nom}</b>
            {claims?.email && <span className={s.mail}>{String(claims.email)}</span>}
            <span className={s.etiq}>{ctx.coache ? 'COACHING INDIVIDUALISÉ' : 'PRÉPARATION CTS'}</span>
          </span>
        </div>
      </Bandeau>
      {ctx.demonstration && <Demonstration ctx={ctx} />}
      {/* Le corps des pages (trame, §5) : des sections à tiret menthe, Nolio et ses données en blocs sauge, partir dans la colonne de droite. */}
      <Corps className={s.avecCote}>
        <div className={s.principal}>
          {coach && (
            <div className={s.groupe}>
              <TitreSection titre="Ton coach" />
              <section className={clsx(s.carte, s.nuit)}>
                <h3 className={s.cH}>{coach.prenom}</h3>
                <p className={s.cP}>
                  {/* Le prénom du coach (§8, point 4, audit du 03/11/2026) : « Juliette relit… » pour ses coachés. */}
                  {coach.texte} {ctx.aLaMain ? 'J’écris tes séances dans Nolio.' : 'Je relis ta préparation et je peux changer une semaine à tout moment.'}
                </p>
                {/* Q5 et Q18 (décisions coach du 05/11/2026 au soir, « A ») : plus de bouton vers le site de Nolio, qui n'ouvrait
                    pas sa conversation ; ses mots restent dans Nolio, la carte le dit. Validé par le coach le 05/11/2026 (1A) ; « sur
                    WhatsApp ou » ajouté le 12/11/2026 (lot 2, point 3, texte validé). */}
                <p className="text-t-detail leading-relaxed text-blanc font-semibold">
                  Écris-moi sur WhatsApp ou dans ton appli Nolio. Mes mots sur ta semaine sont dans Nolio.
                </p>
              </section>
            </div>
          )}

          {estCoach && (
            <nav className={clsx(s.liste, s.seule)} aria-label="Espace coach">
              <Link href="/app/coach"><span><b>Espace coach</b></span><Ic p="chevron" /></Link>
            </nav>
          )}

          {/* C46 (audits du 05/11/2026) : un coaché sans objectif voit aussi Nolio et son accord. */}
          {(d.ecrit || ctx.sansObjectif) && (
            <div className={s.groupe}>
              <TitreSection titre="Nolio et tes données" />
              <Carte id="accord">
                <BlocSauge titre="Nolio">
                  <p>
                    {ctx.aLaMain ? 'Ton coach y écrit tes séances.' : (ctx.coache ? 'J’y prépare tes séances chaque dimanche soir, d’après ta semaine et ton questionnaire.' : 'Tes séances y sont écrites.')}
                    {/* Nolio ne relie une activité à sa séance que le même jour (décision coach du 04/11/2026 au soir) : la
                        phrase de l'acheteur et du coaché, ici et dans l'e-mail de bienvenue. */}
                    {' Tu cours une séance un autre jour ? Déplace-la d’abord dans ton calendrier Nolio.'}
                  </p>
                </BlocSauge>
                {/* Sans accord : le point ambre du bloc (avant, une pastille ambre devant le titre). */}
                <BlocSauge titre="Tes données" aFaire={!d.accord}>
                  <p>
                    {ctx.coache
                      ? (d.accord
                        ? 'Je consulte dans Nolio tes séances faites, ton RPE, ton ressenti et ton Hooper, seulement pour ajuster ta préparation et afficher tes graphiques.'
                        : motsDuQuestionnaire('compteCoacheSansAccord', v9))
                      // L'accord de lecture de l'acheteur (PL7, décision coach du 04/11/2026) : facultatif, recommandé, et juste
                      // sur ce qui est lu (les séances faites et leur durée, dans tous les cas).
                      : affiche?.accord_lecture_le
                        ? `Depuis le ${dateLongue(String(affiche.accord_lecture_le).slice(0, 10), true)}, l’app lit aussi dans Nolio ton RPE, ton ressenti, ton Hooper et la trace de tes séances test, pour en tirer tes repères. Tes séances faites ou manquées et leur durée sont lues dans tous les cas.`
                        : 'Sans accord de lecture, l’app lit seulement tes séances faites ou manquées et leur durée, et tu donnes toi-même tes repères. L’accord est recommandé.'}
                  </p>
                  {!ctx.coache && affiche?.parametres && affiche.accord_lecture_le && <RetirerAccord planId={ctx.cle} />}
                  {!ctx.coache && affiche?.parametres && !affiche.accord_lecture_le && <DonnerAccord planId={ctx.cle} demonstration={ctx.demonstration} />}
                </BlocSauge>
                {/* « Ta course change de date ? » retiré (décision coach du 07/11/2026) : la ligne « Une question sur ton achat ou
                    sur l'app ? » reste, sous la carte. */}
              </Carte>
            </div>
          )}

          {/* Q5 (décision coach du 05/11/2026 au soir, « A », et « pour les plans, pas d'interaction avec moi ») : un acheteur
              nous écrit pour son achat ou l'app, jamais pour son entraînement. Validé par le coach le 05/11/2026 (1A ; le texte de
              la décision). */}
          {!ctx.coache && (
            <nav className={clsx(s.liste, s.seule)} aria-label="Nous écrire">
              <a href={ECRIRE_A_CTS}><span>Une question sur ton achat ou sur l’app ? <strong className="text-vert whitespace-nowrap">Écris-nous ›</strong></span></a>
            </nav>
          )}

          <div className={s.groupe}>
            <TitreSection titre="L’app" />
            {/* La carte entière vient du composant : sans rien à dire sur cet appareil, pas de carte (avant, son titre restait seul). */}
            <Installation titre="Installer l’app" />
            {/* Les documents s'ouvrent dans l'app (décision coach du 19/10/2026) ; les CGV, quand les plans sont en vente. */}
            <nav aria-label="Les documents" className={s.liste}>
              {[...(cgv ? [['cgv', 'Conditions générales']] : []), ['confidentialite', 'Confidentialité'], ['mentions-legales', 'Mentions légales']].map(([slug, titre]) => (
                <Link key={slug} href={`/app/document/${slug}`}><span><b>{titre}</b></span><Ic p="chevron" /></Link>
              ))}
            </nav>
          </div>

          {/* L'avertissement santé de l'acheteur : l'encadré d'attention, la seule zone ambre de la page. */}
          {!ctx.coache && <Avertissement avertissement={ctx.plan.avertissement} />}
        </div>

        {/* En démonstration aussi : leurs actions n'y font rien (lib/app/actionsCompte.ts). */}
        <div className={s.cote}>
          <TitreSection titre="Ta connexion" />
          <Carte><Deconnexion contour /></Carte>
          <Suppression acheteur={!ctx.coache} />
        </div>
      </Corps>
    </Page>
  );
}
