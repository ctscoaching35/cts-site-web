/**
 * Le « monde » des tests du plan acheté : une base en mémoire (les seules opérations employées), et de quoi remplacer les
 * modules qui touchent Supabase, Nolio et la relance. L'état est dans globalThis.__vendu, posé par chaque test.
 */
export const monde = () => globalThis.__vendu;
export const nouveauMonde = () => (globalThis.__vendu = { tables: { comptes: [], achats: [], plans: [], achats_incidents: [] }, alertes: [], session: null, suite: 0 });

function requete(nom) {
  const lignes = () => (monde().tables[nom] ??= []);
  const filtres = [];
  let action = 'select';
  let valeurs = null;
  let une = false;
  const jouer = () => {
    let r = lignes().filter((l) => filtres.every((f) => f(l)));
    if (action === 'insert') {
      if (nom === 'plans' && lignes().some((l) => l.achat_id === valeurs.achat_id)) return { data: null, error: { code: '23505', message: 'doublon' } };
      const ligne = { id: `${nom}-${++monde().suite}`, cree_le: new Date().toISOString(), paye_le: new Date().toISOString(), bienvenue_envoyee_le: null, ...structuredClone(valeurs) };
      lignes().push(ligne);
      r = [ligne];
    } else if (action === 'upsert') {
      const cle = nom === 'achats_incidents' ? 'stripe_session' : 'id';
      const deja = lignes().find((l) => l[cle] === valeurs[cle]);
      r = deja ? [] : [valeurs];
      if (!deja) lignes().push(structuredClone(valeurs));
    } else if (action === 'update') {
      r.forEach((l) => Object.assign(l, structuredClone(valeurs)));
    }
    return { data: une ? r[0] ?? null : structuredClone(r), error: null };
  };
  const q = {
    select: () => q,
    insert: (v) => { action = 'insert'; valeurs = v; return q; },
    upsert: (v) => { action = 'upsert'; valeurs = v; return q; },
    update: (v) => { action = 'update'; valeurs = v; return q; },
    eq: (c, v) => { filtres.push((l) => l[c] === v); return q; },
    gte: (c, v) => { filtres.push((l) => l[c] >= v); return q; },
    limit: () => q,
    single: () => { une = true; return q; },
    maybeSingle: () => { une = true; return q; },
    then: (ok, ko) => Promise.resolve(jouer()).then(ok, ko),
  };
  return q;
}

const auth = {
  admin: {
    createUser: async () => ({ error: null }),
    getUserById: async () => ({ data: { user: { email: 'camille@exemple.fr' } } }),
    generateLink: async () => ({ data: { user: { id: 'compte-1' }, properties: { hashed_token: 'jeton', verification_type: 'magiclink' } }, error: null }),
  },
  getClaims: async () => ({ data: monde().session ? { claims: { sub: monde().session } } : null }),
};
export const clientService = () => ({ from: requete, auth });
export const clientServeur = async () => clientService();
export const supabaseConfigure = () => true;

export const compteDuCoach = async () => 'coach';
export const ficheDansLEquipe = async () => null;
export const planActifDansLEquipe = async () => null;
export const prevenirCoach = async (sujet, texte) => { monde().alertes.push({ sujet, texte }); };
export const retirerRelance = async () => {};
