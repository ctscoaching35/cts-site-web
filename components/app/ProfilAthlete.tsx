'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { enregistrerProfil, type EtatCoach } from '@/lib/app/actionsCoaching';
import { modifierMonProfil } from '@/lib/app/actionsObjectifs';
import { ANCIENNETES, ENTRAINEMENTS, niveauDesFaits } from '@/lib/app/niveau';
import { ACCENTS } from '@/lib/app/accentFond';
import ChoixPointsTrail from './ChoixPointsTrail';
import { pointsTrail, TEXTES_TRAIL } from '@/lib/app/pointsTrail';
import { CRITERES, REPONSES_CRITERE, SANS_CRITERE, TITRE_CRITERES_FICHE, TITRE_CRITERES_MOI } from '@/lib/criteres';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import { textes } from '@/lib/plan';
import { QUESTIONS_COACHING as Q } from '@/lib/app/coachingRegles';
import { ancreDuChamp, TEXTES_A_COMPLETER } from '@/lib/app/aCompleter';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

// PO1 : le profil d'un athlète coaché, modifié à part de ses objectifs, sur sa fiche : par son coach (athleteId), ou par
// lui-même dans son onglet Profil (pourMoi ; décision coach du 20/10/2026). Rempli d'abord, avant tout objectif
// (décision coach du 23/10/2026) : rafraichir recharge la page une fois enregistré, pour passer à la course. Le niveau,
// tiré de deux faits (lib/app/niveau.ts) ; le coach peut le choisir, et son choix l'emporte.
// pointDuDimanche : vrai sous le moteur 9.0 (le questionnaire de la semaine s'appelle « Ton point du dimanche »), choisi par la page, côté serveur.
// manquants : les clés « À compléter » du coaché (lib/app/aCompleter.ts) ; chacune porte un repère à côté de son champ, dont l'id est son ancre.
export default function ProfilAthlete({ athleteId, profil, pourMoi = false, rafraichir = false, pointDuDimanche = false, manquants = [] }: {
  athleteId?: string; profil: Record<string, string | string[]>; pourMoi?: boolean; rafraichir?: boolean; pointDuDimanche?: boolean; manquants?: string[];
}) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(
    pourMoi || !athleteId ? modifierMonProfil : enregistrerProfil.bind(null, athleteId), null);
  const router = useRouter();
  useEffect(() => {
    if (rafraichir && etat?.ok) router.refresh();
  }, [rafraichir, etat, router]);
  const [anciennete, setAnciennete] = useState(String(profil.anciennete ?? ''));
  const [entrainement, setEntrainement] = useState(String(profil.entrainement ?? ''));
  const [choix, setChoix] = useState(String(profil.niveau_coach ?? ''));
  const moi = pourMoi || !athleteId;
  // La réponse d'avant, à quatre cases, d'un profil sans minutes.
  const avant = profil.cote_min ? null : textes.terrain.options.find((o) => o.valeur === profil.terrain);
  const titre = (n: string | null) => textes.niveau.options.find((o) => o.valeur === n)?.titre;
  const desFaits = titre(niveauDesFaits(anciennete, entrainement));
  const jours = Array.isArray(profil.jours_disponibles) ? profil.jours_disponibles : [];
  const champ = 'mt-1.5 w-full min-h-11 rounded-champ border border-indigo/20 px-3 text-sm font-normal text-indigo bg-white';
  // Le repère d'un champ « à compléter » (seulement ceux que la page signale, donc jamais pour le coach).
  const repere = (cle: string) => (manquants.includes(cle)
    ? <span className="ml-1.5 inline-block rounded-full bg-ambre-fond px-2 py-0.5 text-[0.6875rem] font-bold text-ambre-texte align-middle">{TEXTES_A_COMPLETER.repere}</span>
    : null);
  const ancre = (cle: string) => ({ id: ancreDuChamp(cle) });
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-3.5">
      <fieldset className="space-y-2.5">
        <legend className="text-t-detail font-bold text-indigo">{moi ? 'Ton niveau' : 'Son niveau'}{repere('niveau')}</legend>
        <label {...ancre('niveau')} className="block text-xs font-semibold text-indigo scroll-mt-24">
          {moi ? 'Depuis combien de temps cours-tu régulièrement ?' : 'Depuis combien de temps court-il régulièrement ?'}
          <span className="block font-normal text-gris">Au moins deux fois par semaine, sans arrêt de plus de 3 mois.</span>
          <select name="anciennete" value={anciennete} onChange={(e) => setAnciennete(e.target.value)} className={champ} required={moi || !choix}>
            <option value="" disabled>Choisis</option>
            {ANCIENNETES.map((o) => <option key={o.valeur} value={o.valeur}>{o.titre}</option>)}
          </select>
        </label>
        <div role="radiogroup" aria-label={moi ? 'Ton entraînement' : 'Son entraînement'}>
          <div className="text-xs font-semibold text-indigo">{moi ? 'Ton entraînement' : 'Son entraînement'}</div>
          <div className="mt-1.5 space-y-1.5">
            {ENTRAINEMENTS.map((o) => (
              <label key={o.valeur} className="flex items-center gap-2.5 min-h-11 px-3 py-2 rounded-champ border border-indigo/20 bg-white text-sm text-indigo has-[:checked]:border-teal has-[:checked]:bg-sauge">
                <input type="radio" name="entrainement" value={o.valeur} checked={entrainement === o.valeur}
                  onChange={() => setEntrainement(o.valeur)} required={moi || !choix} className="accent-teal" />
                {o.titre}
              </label>
            ))}
          </div>
        </div>
        {moi ? (
          <p className="text-t-detail text-indigo" role="status">
            {profil.niveau_coach
              ? <>Ton niveau, choisi par ton coach : <b>{titre(String(profil.niveau_coach))}</b>.</>
              : desFaits ? <>Ton niveau : <b>{desFaits}</b>. Je le relis.</> : 'Tes deux réponses donnent ton niveau.'}
          </p>
        ) : (
          <label className="block text-xs font-semibold text-indigo">Son niveau
            <select name="niveau_coach" value={choix} onChange={(e) => setChoix(e.target.value)} className={champ}>
              <option value="">{desFaits ? `D’après ses réponses : ${desFaits.toLowerCase()}` : 'D’après ses réponses'}</option>
              {textes.niveau.options.map((o) => <option key={o.valeur} value={o.valeur}>{o.titre}, choisi par toi</option>)}
            </select>
          </label>
        )}
      </fieldset>
      {/* Les deux critères : le coach les remplit sur la fiche, et le coaché aussi, dans son profil, avec les questions du plan (décision du
          coach du 02/12/2026, qui remplace l'entrée 183 du 23/11/2026 : le coach seul). Sans réponse, ils valent « jamais ». TEXTES : BROUILLONS. */}
      <fieldset className="space-y-2.5">
        <legend className="text-t-detail font-bold text-indigo">{moi ? TITRE_CRITERES_MOI : TITRE_CRITERES_FICHE}</legend>
        {CRITERES.map((q) => (
          <label key={q.champ} {...ancre(q.champ)} className="block text-xs font-semibold text-indigo scroll-mt-24">{moi ? q.question : q.fiche}{repere(q.champ)}
            {!moi && <span className="block font-normal text-gris">{q.fichePrecision}</span>}
            <select name={q.champ} defaultValue={String(profil[q.champ] ?? '')} className={champ}>
              <option value="">{moi ? 'Choisis' : SANS_CRITERE}</option>
              {REPONSES_CRITERE.map((r) => <option key={r.valeur} value={r.valeur}>{r.precision ? `${r.titre} — ${r.precision}` : r.titre}</option>)}
            </select>
          </label>
        ))}
      </fieldset>
      {/* La plus longue côte, en minutes (décision du coach du 23/11/2026, entrée 188), à la place des quatre cases du terrain : toujours
          un nombre, sans « pas de côte » (24/11/2026) ; sous 1 min, elle vaut 1 min. Un profil d'avant dit sa réponse à quatre cases
          au-dessous, à remplacer. */}
      <fieldset {...ancre('cote_min')} className="space-y-1.5 scroll-mt-24">
        <legend className="text-xs font-semibold text-indigo leading-relaxed">{moi ? textes.cote.question : textes.cote.sa}{repere('cote_min')}</legend>
        <div className="flex items-center gap-2">
          <input name="cote_min" type="text" inputMode="decimal" aria-label={textes.cote.sa}
            defaultValue={String(profil.cote_min ?? '')} required className={`${champ} !mt-0 !w-24`} />
          <span className="text-xs text-indigo">{textes.cote.unite}</span>
        </div>
        {moi && <p className="text-xs text-gris">{textes.cote.aide}</p>}
        {/* TEXTE : BROUILLON. */}
        {avant && <p className="text-xs text-gris">Réponse d’avant : {avant.description.replace(/\.$/, '').toLowerCase()}.</p>}
      </fieldset>
      {/* Le tapis qui monte (FT3-1, décision coach du 01/11/2026) : facultatif, posé à tous (23/11/2026). */}
      <label className="flex items-start gap-2.5 text-xs font-semibold text-indigo">
        <input type="checkbox" name="tapis" value="oui" defaultChecked={profil.tapis === 'oui'} className="mt-0.5 accent-teal" />
        <span>{moi ? 'J’ai accès à un tapis de course qui monte' : 'Accès à un tapis de course qui monte'}
          <span className="block font-normal text-gris">Utile pour une course qui monte.</span></span>
      </label>
      {/* Facultative (décisions coach du 24/10/2026) : l'accent du terrain de sa saison de fond. Sous la 9.x, ses points forts et faibles (demande du 25/11/2026) ; la réponse d'avant est gardée telle quelle. */}
      {pointDuDimanche ? (
        <>
          <ChoixPointsTrail titre={moi ? TEXTES_TRAIL.ton : TEXTES_TRAIL.son} valeurs={pointsTrail(profil)} />
          <input type="hidden" name="cout_trail" value={String(profil.cout_trail ?? '')} />
        </>
      ) : (
        <label className="block text-xs font-semibold text-indigo">{moi ? 'Ce qui te coûte le plus en trail' : 'Ce qui lui coûte le plus en trail'}
          <select name="cout_trail" defaultValue={String(profil.cout_trail ?? '')} className={champ}>
            <option value="">Pas de réponse</option>
            {ACCENTS.map(([valeur, titre]) => <option key={valeur} value={valeur}>{titre}</option>)}
          </select>
        </label>
      )}
      <fieldset className="space-y-2.5">
        <legend className="text-t-detail font-bold text-indigo">{moi ? 'Ta semaine habituelle' : 'Sa semaine habituelle'}</legend>
        <p className="text-xs text-gris leading-relaxed">
          {moi
            ? motsDuQuestionnaire('profilSemaineMoi', pointDuDimanche)
            : motsDuQuestionnaire('profilSemaineSon', pointDuDimanche)}
        </p>
        <div {...ancre('jours_disponibles')} className="text-xs font-semibold text-indigo scroll-mt-24">Jours disponibles{repere('jours_disponibles')}</div>
        <div className="flex flex-wrap gap-1.5">
          {JOURS.map((j) => (
            <label key={j} className="inline-flex items-center gap-1.5 min-h-10 px-2.5 rounded-champ border border-indigo/20 text-t-detail text-indigo has-[:checked]:bg-teal has-[:checked]:text-white has-[:checked]:border-teal has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal/60 cursor-pointer">
              <input type="checkbox" name="jours_disponibles" value={j} defaultChecked={jours.includes(j)} className="sr-only" />
              {j.charAt(0).toUpperCase() + j.slice(1, 3)}.
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label {...ancre('jour_sl')} className="block text-xs font-semibold text-indigo scroll-mt-24">Sortie longue le{repere('jour_sl')}
            <select name="jour_sl" defaultValue={String(profil.jour_sl ?? '')} className={champ} required>
              <option value="" disabled>Choisis</option>
              {JOURS.map((j) => <option key={j} value={j}>{j.charAt(0).toUpperCase() + j.slice(1)}</option>)}
            </select>
          </label>
          <label {...ancre('freq_hebdo')} className="block text-xs font-semibold text-indigo scroll-mt-24">{moi ? textes.disponibilite.seances : textes.disponibilite.seancesDuCoach}{repere('freq_hebdo')}
            <input name="freq_hebdo" type="number" min={1} max={7} defaultValue={String(profil.freq_hebdo ?? '')} className={champ} required />
          </label>
        </div>
        {/* Le volume par semaine et la plus longue sortie, déclarés, en durée (comme au plan) : gardés dans le dossier, pas encore envoyés au moteur. Facultatifs ici. */}
        <div className="grid grid-cols-2 gap-2.5">
          <label {...ancre('volume_hebdo_actuel')} className="block text-xs font-semibold text-indigo scroll-mt-24">{moi ? Q.semaine.volume : Q.carte.volume}{repere('volume_hebdo_actuel')}
            <input name="volume_hebdo_actuel" type="text" placeholder="4h30" defaultValue={String(profil.volume_hebdo_actuel ?? '')} className={champ} />
            <span className="block font-normal text-gris">{Q.semaine.volumeAide}</span>
          </label>
          <label {...ancre('sortie_longue_actuelle')} className="block text-xs font-semibold text-indigo scroll-mt-24">{moi ? Q.semaine.longue : Q.carte.sortieLongue}{repere('sortie_longue_actuelle')}
            <input name="sortie_longue_actuelle" type="text" placeholder="1h30" defaultValue={String(profil.sortie_longue_actuelle ?? '')} className={champ} />
            <span className="block font-normal text-gris">{Q.semaine.longueAide}</span>
          </label>
        </div>
      </fieldset>
      <button type="submit" disabled={enCours} className="min-h-11 px-4 rounded-champ bg-teal text-white text-sm font-bold disabled:opacity-50">
        {enCours ? 'Enregistrement…' : pourMoi ? 'Enregistrer mon profil' : 'Enregistrer son profil'}
      </button>
      {etat?.message && <p className={etat.ok ? 'text-sm text-teal font-semibold' : 'text-sm text-indigo'} role="status">{etat.message}</p>}
    </form>
  );
}
