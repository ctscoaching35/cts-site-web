/**
 * Qui est là ? (app gratuite, lot A1) : visiteur, compte gratuit, ou tout ce qui existait (« normal »). Lu une fois par
 * requête. En mode « coupe », aucune lecture : le cas est « normal » et rien ne change.
 */
import { cache } from 'react';
import { plansDuCompte } from './contexte';
import { ficheDuCompte } from './demandes';
import { demonstrationOuverte } from './demonstrationPorte';
import { decider, modeAppGratuite, type CasDeVisite, type ModeAppGratuite } from './gratuitRegles';
import { gratuitOuvert } from './gratuit';
import { coachConnecte } from './nolio';
import { clientServeur, supabaseConfigure } from './supabase';

// coache : le compte est celui d'un athlète coaché (sa fiche), qui voit l'app gratuite plus sa carte « Ton profil de traileur »
// (décision du coach du 06/12/2026 : même app pour tous, une seule chose en plus) ; prenom : le sien, tiré du nom de sa fiche.
export type Acces = { cas: CasDeVisite; mode: ModeAppGratuite; compteId?: string; email?: string; coache?: boolean; prenom?: string | null };

// Le prénom d'un nom de fiche (« Prénom Nom », comme dans Nolio) : le premier mot ; rien si le nom est vide.
export const prenomDe = (nom: string | null | undefined): string | null => (nom ?? '').trim().split(/\s+/)[0] || null;

export const lireAcces = cache(async (): Promise<Acces> => {
  const mode = modeAppGratuite();
  if (mode === 'coupe') return { cas: 'normal', mode };
  const ouvertPourLui = await gratuitOuvert();
  // Sans Supabase (la démonstration, en développement seulement) : le visiteur, sans compte possible.
  if (!supabaseConfigure()) return { cas: ouvertPourLui && demonstrationOuverte() ? 'visiteur' : 'normal', mode };
  const { data } = await (await clientServeur()).auth.getClaims();
  const compteId = data?.claims?.sub ? String(data.claims.sub) : null;
  if (!compteId) return { cas: decider({ mode, ouvertPourLui, session: false, sansPlan: false }), mode };
  const email = String(data?.claims?.email ?? '');
  // Sans plan, ni coach : les mêmes lectures que contexte() pour décider qu'un compte n'a rien à lui. Un COACHÉ (sa fiche, et
  // seulement des objectifs de coaching) est compté avec eux : il voit l'app gratuite, plus sa carte de traileur (06/12/2026).
  const [plans, fiche, coach] = ouvertPourLui ? await Promise.all([plansDuCompte(compteId), ficheDuCompte(compteId), coachConnecte()]) : [[], null, false];
  const sansPlan = ouvertPourLui && !coach && plans.every((p) => p.coache);
  return { cas: decider({ mode, ouvertPourLui, session: true, sansPlan }), mode, compteId, email, coache: Boolean(fiche) && !coach, prenom: prenomDe(fiche?.nom) };
});

export const estGratuit = (a: Acces) => a.cas === 'visiteur' || a.cas === 'gratuit';
