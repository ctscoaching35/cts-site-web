import { cookies } from 'next/headers';
import { prixLePlusBas } from '@/lib/app/prix';
import { redirect } from 'next/navigation';
import AccueilAthlete from '@/components/app/AccueilAthlete';
import AccueilCoache from '@/components/app/AccueilCoache';
import AccueilCompte from '@/components/app/AccueilCompte';
import { COOKIE_BIENVENUE, COOKIE_DEMARRAGE, COOKIE_MONTRE, demarrageMasque, montreCochee } from '@/lib/app/bienvenue';
import type { Metadata } from 'next';
import AccueilGratuit from '@/components/app/AccueilGratuit';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { lireBibliotheque } from '@/lib/app/bibliotheque';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { profilDuCompteGratuit } from '@/lib/app/donneesGratuit';
import { coursesDeDemonstration, testsDeDemonstration } from '@/lib/app/demonstrationSaison';
import { saisonDuCompteOuvert } from '@/lib/app/saisonDonnees';
import { supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';
import { carteTonPlan } from '@/lib/app/carteTonPlanPur';
import { COOKIE_PLAN } from '@/lib/app/planChoisi';
import { plansDeLAccueil } from '@/lib/app/planVenduCompte';
import { lireTonPlan } from '@/lib/tonPlan';
import CarteTonPlan from '@/components/app/CarteTonPlan';
import RappelVerification from '@/components/app/RappelVerification';
import { contexte, lien, objectifAVenir, type Recherche } from '@/lib/app/contexte';
import { nombreDeDossiers } from '@/lib/app/dossiersGratuit';

// Le gabarit du titre (app/app/layout.tsx) ne vaut que pour les pages filles : l'accueil écrit le sien en entier.
export const metadata: Metadata = { title: { absolute: 'Accueil · CTS' } };

// L'accueil de l'athlète connecté (components/app/AccueilAthlete.tsx).
export default async function Accueil({ searchParams }: { searchParams: Recherche }) {
  // L'app gratuite (lot A1), seulement quand l'interrupteur l'ouvre pour lui : un visiteur ou un compte sans plan. Sinon, rien
  // ne change.
  const acces = await lireAcces();
  if (estGratuit(acces)) {
    const [familles, plans] = [lireBibliotheque(), await planOuvert()];
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const prixDes = plans ? await prixLePlusBas() : null;
    // La démonstration (développement seulement) : ?compte=1 montre l'accueil d'un compte gratuit rempli, ?compte=vide un
    // compte neuf.
    const recherche0 = await searchParams;
    // ?coache=1 : l'accueil d'un coaché (le même, avec son prénom), en démonstration seulement.
    const demo = !supabaseConfigure() && demonstrationOuverte() ? (recherche0.compte ?? (recherche0.coache === '1' ? '1' : undefined)) : undefined;
    if (demo === '1' || demo === 'vide') {
      const rempli = demo === '1';
      return <AccueilCompte initiales="C" prenom={recherche0.coache === '1' ? 'Camille' : null} courses={rempli ? await coursesDeDemonstration(jour) : []} disponible
        dossiers={rempli ? 1 : 0} tests={rempli ? await testsDeDemonstration() : {}} jour={jour} familles={familles} planOuvert={plans} prixDes={prixDes} suite={`compte=${demo}`} coache={recherche0.coache === '1'} />;
    }
    if (acces.cas === 'gratuit' && acces.compteId) {
      const [saison, profil, dossiers] = await Promise.all([
        saisonDuCompteOuvert(acces, searchParams), profilDuCompteGratuit(acces.compteId), nombreDeDossiers(acces.compteId)]);
      // Un plan acheté dont les réponses sont à vérifier (444) : le même rappel que l'e-mail.
      // Son plan en une carte, qui mène à sa page « Ton plan » ; jamais en double du rappel (19/12/2026).
      const { aVerifier, affiche } = await plansDeLAccueil((await cookies()).get(COOKIE_PLAN)?.value.split('@')[0], jour);
      const vue = affiche ? lireTonPlan(affiche.donnees.vendu.ton_plan) : null;
      const tonPlan = carteTonPlan(affiche, jour, aVerifier?.id ?? null, vue && { debut: vue.debut, semaines: vue.semaines.length });
      return <AccueilCompte avis={<>{tonPlan && <CarteTonPlan carte={tonPlan} />}{aVerifier && <RappelVerification plan={aVerifier} />}</>} initiales={(acces.prenom ?? acces.email ?? '').trim().charAt(0).toUpperCase() || 'CTS'} prenom={acces.prenom ?? null} courses={saison.courses}
        disponible={saison.disponible} dossiers={dossiers} tests={profil.tests} jour={jour} familles={familles} planOuvert={plans} prixDes={prixDes} coache={Boolean(acces.coache)} acheteur={Boolean(affiche || aVerifier)} />;
    }
    return <AccueilGratuit familles={familles} planOuvert={plans} prixDes={prixDes} />;
  }
  const ctx = await contexte(searchParams, { sansObjectif: true });
  // La première fois sur cet appareil : l'écran de bienvenue d'un acheteur (cadrage, 2.6), son avertissement santé lu
  // avant d'entrer ; un coaché entre directement (décision coach du 20/10/2026).
  // En démonstration, sans cookie : la bienvenue est un état à part (/app/bienvenue), « Pour bien démarrer » se masque
  // par l'adresse (?demarrage=masque).
  if (!ctx.demonstration && !ctx.coache && !(await cookies()).get(COOKIE_BIENVENUE)) redirect(lien('/app/bienvenue', ctx));
  // « Pour bien démarrer » (décision coach du 21/10/2026), tant qu'elle n'est pas masquée sur cet appareil, pour ce plan
  // (C12 ; un coaché sans objectif : « sans-objectif »).
  const demarrage = ctx.demo ? ctx.demo.demarrage
    : !demarrageMasque((await cookies()).get(COOKIE_DEMARRAGE)?.value, ctx.sansObjectif ? 'sans-objectif' : ctx.cle);
  const demande = (await searchParams).demande === 'envoyee';
  // Le coaché a son accueil (lot 1 de l'app) ; celui de l'acheteur d'un plan ne change pas.
  if (ctx.coache) return <AccueilCoache ctx={ctx} demarrage={demarrage} demande={demande} mode={acces.mode} aVenirSurSonCompte={objectifAVenir} />;
  // L'appli Nolio et la montre cochées d'un appui, pour ce plan (décision coach du 07/11/2026) ; en démonstration, jamais
  // retenues.
  const montre = !ctx.demo && !ctx.sansObjectif && montreCochee((await cookies()).get(COOKIE_MONTRE)?.value, ctx.cle);
  // Ses dossiers de course de l'app gratuite (lot B), lisibles ici : hors du mode « coupe », pour un compte qui en a.
  const dossiers = acces.mode !== 'coupe' && acces.compteId && !ctx.demonstration ? await nombreDeDossiers(acces.compteId) : 0;
  return <AccueilAthlete ctx={ctx} demarrage={demarrage} montre={montre} demande={demande} aVenir={objectifAVenir} dossiers={dossiers} />;
}
