'use client';

import { useActionState, useState } from 'react';
import { effacerZones, enregistrerFcSeuil2, enregistrerParole, enregistrerVitesseCritique, type EtatZones } from '@/lib/app/actionsZones';
import type { CleTest } from '@/lib/app/plan';
import { refusDuTest, type RefusTest } from '@/lib/app/zones';
import SaisieEfforts from './SaisieEfforts';
import { BOUTON, BOUTON_DANGER, BOUTON_SECONDAIRE, CHAMP } from './Ui';

// Q4 (décision coach du 05/11/2026 au soir, « A ») : au style de l'app (champs arrondis, libellés sans capitales, le
// bouton vert arrondi) ; avant, celui du site.
const etiquette = 'block text-xs font-semibold text-indigo mb-1.5';

const ACTIONS = { parole: enregistrerParole, vitesse_critique: enregistrerVitesseCritique, fc_seuil2: enregistrerFcSeuil2 };

// La saisie d'un test de « Tes tests » (cadrage §7.1) : la case de consentement tant qu'il n'a pas été donné pour ce
// plan (Z2), la FC ou les deux efforts de la vitesse critique (Z4). En démonstration, le formulaire se montre ; rien ne
// s'enregistre.
export default function FormulaireZones({
  cle, planId, consentement, consentementDonne, valeurActuelle, allureActuelle, demonstration, principal = true,
}: {
  cle: CleTest; planId: string; consentement: string; consentementDonne: boolean; valeurActuelle: string | null;
  // L'allure du palier du test de la parole déjà enregistrée, [minutes, secondes] (moteur 8.320).
  allureActuelle?: [string, string] | null;
  demonstration: boolean;
  // Le bouton vert, l'action principale de l'écran ; les autres tests en contour.
  principal?: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatZones, FormData>(ACTIONS[cle].bind(null, planId), null);
  const [demo, setDemo] = useState<string | null>(null);
  // Le 3 min d'abord, l'ordre du test depuis le 07/11/2026 (décision coach).
  const [efforts, setEfforts] = useState<[[string, string], [string, string]]>([['3:00', ''], ['12:00', '']]);
  const [refus, setRefus] = useState<RefusTest | null>(null);
  // Une saisie refusée à l'écran ne part pas ; un ancien message du serveur s'efface devant le refus.
  const envoyer = (e: React.FormEvent) => {
    const r = cle === 'vitesse_critique' ? refusDuTest(efforts) : null;
    setRefus(r);
    if (r) { e.preventDefault(); return; }
    if (demonstration) { e.preventDefault(); setDemo('Démonstration : rien ne s’enregistre.'); }
  };
  const message = refus ? null : demo ?? etat?.message ?? null;
  return (
    <form action={action} onSubmit={envoyer}
      // Après l'envoi, React viderait les champs : sur un refus, la saisie serait à refaire.
      onReset={(e) => e.preventDefault()}
      className="space-y-3">
      {cle === 'vitesse_critique' ? (
        <SaisieEfforts noms={[['duree1', 'distance1'], ['duree2', 'distance2']]} valeurs={efforts} refus={refus}
          onChange={(i, j, v) => {
            setRefus(null);
            setEfforts((avant) => avant.map((x, k) => (k === i ? x.map((y, l) => (l === j ? v : y)) : x)) as [[string, string], [string, string]]);
          }} />
      ) : (
        <div className="flex flex-wrap gap-3">
          <label className="block w-32">
            <span className={etiquette}>Ta FC (bpm)</span>
            <input name="fc" inputMode="numeric" defaultValue={valeurActuelle ?? ''} placeholder="152" className={CHAMP} />
          </label>
          {cle === 'parole' && (
            // L'allure du palier, comme le calculateur : elle recoupe le seuil 1 avec la vitesse critique.
            <fieldset className="block">
              <legend className={etiquette}>Allure de ce palier (min : s par km)</legend>
              <div className="flex items-center gap-1.5">
                <input name="allure_min" inputMode="numeric" defaultValue={allureActuelle?.[0] ?? ''} placeholder="6" aria-label="Minutes" className={`${CHAMP} !w-16 text-center`} />
                <span className="text-indigo font-bold">:</span>
                <input name="allure_sec" inputMode="numeric" defaultValue={allureActuelle?.[1] ?? ''} placeholder="00" aria-label="Secondes" className={`${CHAMP} !w-16 text-center`} />
              </div>
            </fieldset>
          )}
        </div>
      )}
      {!consentementDonne && (
        <label className="flex gap-2.5 items-start text-sm text-gris cursor-pointer">
          <input type="checkbox" name="consentement" className="mt-1 w-4 h-4 accent-vert" />
          <span>{consentement}</span>
        </label>
      )}
      <button type="submit" disabled={enCours} className={principal ? BOUTON : BOUTON_SECONDAIRE}>
        {valeurActuelle ? 'Mettre à jour' : 'Enregistrer'}
      </button>
      {message && (
        <p role="status" className={etat?.ok ? 'text-t-texte text-vert font-semibold' : 'text-sm text-indigo'}>{message}</p>
      )}
    </form>
  );
}

// Effacer ses repères (C1 et C30, audits du 05/11/2026) : un vrai bouton de 44 px, et une confirmation avant.
export function EffacerReperes({ planId, libelle }: { planId: string; libelle: string }) {
  return (
    <details className="bg-blanc rounded-carte border border-bord shadow-relief px-4">
      <summary className="cursor-pointer list-none flex items-center min-h-12 text-sm font-bold text-danger">{libelle}</summary>
      <form action={effacerZones.bind(null, planId)} className="pb-4 space-y-2">
        {/* Validé par le coach le 05/11/2026 (1A). */}
        <p className="text-sm text-gris leading-relaxed">Tes valeurs sont effacées : tes séances repartent de ton effort ressenti.</p>
        <button type="submit" className={BOUTON_DANGER}>Confirmer</button>
      </form>
    </details>
  );
}
