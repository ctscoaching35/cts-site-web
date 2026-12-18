/**
 * L'INTERRUPTEUR DE LA VENTE EN BASE (décision 697 du coach) : la ligne `plans_ouverts` de la table `reglages` ouvre les
 * plans à tous sans nouvelle mise en ligne. Lue par le serveur avec la clé de service, gardée 30 s. Fermé par défaut :
 * variables absentes, table ou ligne absente, erreur, lenteur = FERMÉ. Seul lib/planAcces.ts l'appelle (et le proxy
 * l'importe avec lui : aucune autre dépendance que le client Supabase).
 */
import { createClient } from '@supabase/supabase-js';

export const DUREE_CACHE_REGLAGE_MS = 30_000;
const DELAI_MS = 2_000;

let garde: { ouvert: boolean; jusqua: number } | null = null;

export async function plansOuvertsEnBase(maintenant = Date.now()): Promise<boolean> {
  if (garde && maintenant < garde.jusqua) return garde.ouvert;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) return false;
  let ouvert = false;
  try {
    // L'origine seule : l'adresse copiée depuis « Data API » finit parfois par /rest/v1/ (lib/app/supabase.ts).
    const base = createClient(new URL(url).origin, cle, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (entree, init) => fetch(entree, { ...init, cache: 'no-store', signal: AbortSignal.timeout(DELAI_MS) }) },
    });
    const { data, error } = await base.from('reglages').select('valeur').eq('cle', 'plans_ouverts').retry(false).maybeSingle();
    ouvert = !error && data?.valeur === true;
  } catch {
    ouvert = false;
  }
  garde = { ouvert, jusqua: maintenant + DUREE_CACHE_REGLAGE_MS };
  return ouvert;
}
