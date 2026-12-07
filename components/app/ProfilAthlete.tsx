'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';
import { enregistrerProfil, type EtatCoach } from '@/lib/app/actionsCoaching';
import { modifierMonProfil } from '@/lib/app/actionsObjectifs';
import { ACCENTS } from '@/lib/app/accentFond';
import ChoixPointsTrail from './ChoixPointsTrail';
import { pointsTrail, TEXTES_TRAIL } from '@/lib/app/pointsTrail';
import { CRITERES, REPONSES_CRITERE, SANS_CRITERE, TITRE_CRITERES_FICHE, TITRE_CRITERES_MOI } from '@/lib/criteres';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import { textes } from '@/lib/plan';
import { QUESTIONS_COACHING as Q } from '@/lib/app/coachingRegles';
import { coteAEcrire } from '@/lib/cote';
import { ancreDuChamp, TEXTES_A_COMPLETER } from '@/lib/app/aCompleter';
import { BOUTON, CHAMP } from './Ui';
import s from './habillage/habillage.module.css';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

// PO1 : le profil d'un athlète coaché, modifié à part de ses objectifs, sur sa fiche : par son coach (athleteId), ou par
// lui-même dans son onglet Profil (pourMoi ; décision coach du 20/10/2026). Rempli d'abord, avant tout objectif
// (décision coach du 23/10/2026) : rafraichir recharge la page une fois enregistré, pour passer à la course.
// PLUS DE NIVEAU (décision du coach du 02/12/2026, « je ne veux que les questions qui vont nous intéresser pour le moteur ») : le moteur 9.x
// ne le lit plus, les deux critères l'ont remplacé ; ni saisi ni affiché ici, les valeurs déjà enregistrées restent (lireProfil).
// pointDuDimanche : vrai sous le moteur 9.0 (le questionnaire de la semaine s'appelle « Ton point du dimanche »), choisi par la page, côté serveur.
// manquants : les clés « À compléter » du coaché (lib/app/aCompleter.ts) ; chacune porte un repère à côté de son champ, dont l'id est son ancre.
// LE CORPS DES PAGES (docs/TRAME_VISUELLE.md, 03/12/2026) : dans le profil du coaché (moi), chaque groupe de questions est un bloc sauge, une
// question courte se répond par des pastilles (.chip) et non par une liste déroulante, et le repère d'un champ à compléter n'est plus qu'un
// point ambre (le bloc « À compléter » de la page les nomme déjà). La fiche que remplit le coach garde ses listes (et son « Pas renseigné »).
export default function ProfilAthlete({ athleteId, profil, pourMoi = false, rafraichir = false, pointDuDimanche = false, manquants = [], semaineDuCoach = false }: {
  athleteId?: string; profil: Record<string, string | string[]>; pourMoi?: boolean; rafraichir?: boolean; pointDuDimanche?: boolean; manquants?: string[]; semaineDuCoach?: boolean;
}) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(
    pourMoi || !athleteId ? modifierMonProfil : enregistrerProfil.bind(null, athleteId), null);
  const router = useRouter();
  useEffect(() => {
    if (rafraichir && etat?.ok) router.refresh();
  }, [rafraichir, etat, router]);
  const moi = pourMoi || !athleteId;
  // La réponse d'avant, à quatre cases, d'un profil sans minutes.
  const avant = profil.cote_min ? null : textes.terrain.options.find((o) => o.valeur === profil.terrain);
  const jours = Array.isArray(profil.jours_disponibles) ? profil.jours_disponibles : [];
  const champ = moi ? `mt-1.5 ${CHAMP} min-h-12 font-medium`
    : 'mt-1.5 w-full min-h-11 rounded-champ border border-indigo/20 px-3 text-sm font-normal text-indigo bg-white';
  // Le repère d'un champ « à compléter » (seulement ceux que la page signale, donc jamais pour le coach) : un point ambre, et ses mots pour un lecteur d'écran.
  const repere = (cle: string) => (manquants.includes(cle)
    ? <span className={s.aFaire}><span className="sr-only"> ({TEXTES_A_COMPLETER.repere})</span></span>
    : null);
  const ancre = (cle: string) => ({ id: ancreDuChamp(cle) });
  // Un bloc sauge par groupe de questions, dans le profil du coaché ; sur la fiche du coach, rien ne change.
  const bloc = (classes: string) => (moi ? `${s.blocSauge} ${classes}` : classes);
  const titre = moi ? s.blocTitre : 'text-t-detail font-bold text-indigo';
  const question = moi ? 'text-t-detail font-semibold text-indigo leading-snug' : 'text-xs font-semibold text-indigo';
  const aide = moi ? 'text-t-note text-gris leading-relaxed' : 'text-xs text-gris';
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className={moi ? 'space-y-3' : 'space-y-3.5'}>
      {/* Les deux critères : le coach les remplit sur la fiche, et le coaché aussi, dans son profil, avec les questions du plan (décision du
          coach du 02/12/2026, qui remplace l'entrée 183 du 23/11/2026 : le coach seul). Sans réponse, ils valent « jamais ». TEXTES : BROUILLONS. */}
      <fieldset className={bloc('space-y-2.5')}>
        <legend className={titre}>{moi ? TITRE_CRITERES_MOI : TITRE_CRITERES_FICHE}</legend>
        {moi && CRITERES.map((q) => (
          <div key={q.champ} {...ancre(q.champ)} role="radiogroup" aria-label={q.question} className="space-y-2 scroll-mt-24">
            <p className={question}>{q.question}{repere(q.champ)}</p>
            <div className={s.chips}>
              {REPONSES_CRITERE.map((r) => (
                <label key={r.valeur} className={s.chip}>
                  <input type="radio" name={q.champ} value={r.valeur} defaultChecked={profil[q.champ] === r.valeur} />
                  {r.titre}
                </label>
              ))}
            </div>
          </div>
        ))}
        {/* L'échelle des deux questions, dite une fois (les mots des précisions de lib/criteres.ts). */}
        {moi && (
          <p className={aide}>
            {REPONSES_CRITERE.filter((r) => r.precision).map((r) => `${r.titre} : ${r.precision}`).join(' · ')}.
          </p>
        )}
        {!moi && CRITERES.map((q) => (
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
      <div className={bloc(moi ? 'space-y-3' : 'space-y-3.5')}>
      <fieldset {...ancre('cote_min')} className="space-y-1.5 scroll-mt-24">
        <legend className={moi ? question : 'text-xs font-semibold text-indigo leading-relaxed'}>{moi ? textes.cote.question : textes.cote.sa}{repere('cote_min')}</legend>
        <div className="flex items-center gap-2">
          <input name="cote_min" type="text" inputMode="text" placeholder="3'30" aria-label={textes.cote.sa}
            defaultValue={coteAEcrire(profil.cote_min) ?? String(profil.cote_min ?? '')} required className={`${champ} !mt-0 !w-24`} />
          <span className={moi ? 'text-t-detail text-indigo' : 'text-xs text-indigo'}>{textes.cote.unite}</span>
        </div>
        {moi && <p className={aide}>{textes.cote.aide}</p>}
        {/* TEXTE : BROUILLON. */}
        {avant && <p className={aide}>Réponse d’avant : {avant.description.replace(/\.$/, '').toLowerCase()}.</p>}
      </fieldset>
      {/* Le tapis qui monte (FT3-1, décision coach du 01/11/2026) : facultatif, posé à tous (23/11/2026). */}
      <label className={moi ? 'flex items-start gap-2.5 min-h-11 text-t-detail font-semibold text-indigo cursor-pointer' : 'flex items-start gap-2.5 text-xs font-semibold text-indigo'}>
        <input type="checkbox" name="tapis" value="oui" defaultChecked={profil.tapis === 'oui'} className={moi ? 'mt-0.5 h-[18px] w-[18px] accent-vert' : 'mt-0.5 accent-teal'} />
        <span>{moi ? 'J’ai accès à un tapis de course qui monte' : 'Accès à un tapis de course qui monte'}
          <span className="block font-normal text-gris">Utile pour une course qui monte.</span></span>
      </label>
      </div>
      <div className={bloc('')}>
      {/* Facultative (décisions coach du 24/10/2026) : l'accent du terrain de sa saison de fond. Sous la 9.x, ses points forts et faibles (demande du 25/11/2026) ; la réponse d'avant est gardée telle quelle. */}
      {pointDuDimanche ? (
        <>
          <ChoixPointsTrail titre={moi ? TEXTES_TRAIL.ton : TEXTES_TRAIL.son} valeurs={pointsTrail(profil)} trame={moi} />
          <input type="hidden" name="cout_trail" value={String(profil.cout_trail ?? '')} />
        </>
      ) : (
        <label className={`block ${question}`}>{moi ? 'Ce qui te coûte le plus en trail' : 'Ce qui lui coûte le plus en trail'}
          <select name="cout_trail" defaultValue={String(profil.cout_trail ?? '')} className={champ}>
            <option value="">Pas de réponse</option>
            {ACCENTS.map(([valeur, titre]) => <option key={valeur} value={valeur}>{titre}</option>)}
          </select>
        </label>
      )}
      </div>
      <fieldset className={bloc('space-y-2.5')}>
        <legend className={titre}>{moi ? 'Ta semaine habituelle' : 'Sa semaine habituelle'}</legend>
        <p className={moi ? aide : 'text-xs text-gris leading-relaxed'}>
          {moi
            ? (semaineDuCoach ? 'Ta semaine de tous les jours : ton coach s’en sert pour écrire tes semaines.' : motsDuQuestionnaire('profilSemaineMoi', pointDuDimanche))
            : motsDuQuestionnaire('profilSemaineSon', pointDuDimanche)}
        </p>
        <div {...ancre('jours_disponibles')} className={`${question} scroll-mt-24`}>Jours disponibles{repere('jours_disponibles')}</div>
        <div className={moi ? s.chips : 'flex flex-wrap gap-1.5'}>
          {JOURS.map((j) => (
            <label key={j} className={moi ? s.chip : "inline-flex items-center gap-1.5 min-h-10 px-2.5 rounded-champ border border-indigo/20 text-t-detail text-indigo has-[:checked]:bg-teal has-[:checked]:text-white has-[:checked]:border-teal has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal/60 cursor-pointer"}>
              <input type="checkbox" name="jours_disponibles" value={j} defaultChecked={jours.includes(j)} className={moi ? undefined : 'sr-only'} />
              {j.charAt(0).toUpperCase() + j.slice(1, 3)}.
            </label>
          ))}
        </div>
        {/* Le jour de la sortie longue : sept pastilles, un seul choix (dans le profil du coaché). */}
        {moi && (
          <div {...ancre('jour_sl')} role="radiogroup" aria-label="Sortie longue le" className="space-y-2 scroll-mt-24">
            <p className={question}>Sortie longue le{repere('jour_sl')}</p>
            <div className={s.chips}>
              {JOURS.map((j) => (
                <label key={j} className={s.chip}>
                  <input type="radio" name="jour_sl" value={j} defaultChecked={profil.jour_sl === j} required />
                  {j.charAt(0).toUpperCase() + j.slice(1, 3)}.
                </label>
              ))}
            </div>
          </div>
        )}
        {/* Le nombre de séances : sept pastilles, de 1 à 7 (le même champ, la même vérification à l'enregistrement). */}
        {moi && (
          <div {...ancre('freq_hebdo')} role="radiogroup" aria-label={textes.disponibilite.seances} className="space-y-2 scroll-mt-24">
            <p className={question}>{textes.disponibilite.seances}{repere('freq_hebdo')}</p>
            <div className={s.chips}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <label key={n} className={s.chip}>
                  <input type="radio" name="freq_hebdo" value={n} defaultChecked={String(profil.freq_hebdo ?? '') === String(n)} required />
                  {n}
                </label>
              ))}
            </div>
          </div>
        )}
        {!moi && (
          <div className="grid grid-cols-2 gap-2.5">
            <label {...ancre('jour_sl')} className="block text-xs font-semibold text-indigo scroll-mt-24">Sortie longue le{repere('jour_sl')}
              <select name="jour_sl" defaultValue={String(profil.jour_sl ?? '')} className={champ} required>
                <option value="" disabled>Choisis</option>
                {JOURS.map((j) => <option key={j} value={j}>{j.charAt(0).toUpperCase() + j.slice(1)}</option>)}
              </select>
            </label>
            <label {...ancre('freq_hebdo')} className="block text-xs font-semibold text-indigo scroll-mt-24">{textes.disponibilite.seancesDuCoach}{repere('freq_hebdo')}
              <input name="freq_hebdo" type="number" min={1} max={7} defaultValue={String(profil.freq_hebdo ?? '')} className={champ} required />
            </label>
          </div>
        )}
        {/* Le volume par semaine et la plus longue sortie, déclarés, en durée (comme au plan) : gardés dans le dossier, pas encore envoyés au moteur. Facultatifs ici. */}
        <div className={moi ? 'grid sm:grid-cols-2 gap-2.5' : 'grid grid-cols-2 gap-2.5'}>
          <label {...ancre('volume_hebdo_actuel')} className={`block ${question} scroll-mt-24`}>{moi ? Q.semaine.volume : Q.carte.volume}{repere('volume_hebdo_actuel')}
            <input name="volume_hebdo_actuel" type="text" placeholder="4h30" defaultValue={String(profil.volume_hebdo_actuel ?? '')} className={champ} />
            <span className={`block font-normal text-gris ${moi ? 'mt-1 text-t-note' : ''}`}>{Q.semaine.volumeAide}</span>
          </label>
          <label {...ancre('sortie_longue_actuelle')} className={`block ${question} scroll-mt-24`}>{moi ? Q.semaine.longue : Q.carte.sortieLongue}{repere('sortie_longue_actuelle')}
            <input name="sortie_longue_actuelle" type="text" placeholder="1h30" defaultValue={String(profil.sortie_longue_actuelle ?? '')} className={champ} />
            <span className={`block font-normal text-gris ${moi ? 'mt-1 text-t-note' : ''}`}>{Q.semaine.longueAide}</span>
          </label>
        </div>
      </fieldset>
      <button type="submit" disabled={enCours} className={moi ? `${BOUTON} w-full sm:w-auto` : 'min-h-11 px-4 rounded-champ bg-teal text-white text-sm font-bold disabled:opacity-50'}>
        {enCours ? 'Enregistrement…' : pourMoi ? 'Enregistrer mon profil' : 'Enregistrer son profil'}
      </button>
      {etat?.message && <p className={etat.ok ? 'text-sm text-teal font-semibold' : 'text-sm text-indigo'} role="status">{etat.message}</p>}
    </form>
  );
}
