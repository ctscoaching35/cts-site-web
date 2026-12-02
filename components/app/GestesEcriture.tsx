'use client';

import { useActionState, useState } from 'react';
import { formatRouteDe } from '@/lib/app/route';
import { BOUTON, BOUTON_DANGER } from './Ui';
import {
  ajouterCourse, ajouterTraceObjectif, annulerSemaine, appliquerLaSemaineDuLundiGeste, arreterPreparationRemboursee, demarrerDansNolio, donnerMonAccord, modifierCourse, modifierCourseObjectif, reessayerLaSemaine, retirerCourse, retirerMonAccord,
  type EtatGeste,
} from '@/lib/app/actionsEcriture';

// Les gestes de l'écriture semaine par semaine (lib/app/actionsEcriture.ts) : démarrer un objectif dans Nolio, annuler
// les ajustements d'une semaine, ajouter une course secondaire.
function Message({ etat }: { etat: EtatGeste }) {
  if (!etat?.message) return null;
  return <p className={etat.ok ? 'text-sm text-teal font-semibold' : 'text-sm text-indigo'} role="status">{etat.message}</p>;
}

// Le lundi du départ, au choix du coach (décision coach du 22/10/2026) : vide, dès que possible ; premier : le premier
// lundi possible, dernier : celui de la semaine de course ; programme : un départ déjà programmé, que le geste déplace.
// libelle, pourquoi, aide, classe : les mots et le bouton de la page d'un athlète sous la 9.x (« Lancer sa préparation », décision 241, moment 2) ; sans eux, ceux de la page de l'objectif.
export function DemarrerNolio({ planId, actif, lundi, premier, dernier, programme, libelle = 'Démarrer dans Nolio', pourquoi = 'Associe d’abord l’athlète à Nolio, sur sa fiche.',
  aide = 'Vide : dès que possible. Plus tard : par exemple après un objectif que tu prépares à la main.', classe = 'btn btn-primary !py-2.5 disabled:opacity-50' }: {
  planId: string; actif: boolean; lundi: string; premier: string; dernier: string; programme: boolean; libelle?: string; pourquoi?: string; aide?: string; classe?: string;
}) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(demarrerDansNolio.bind(null, planId), null);
  const champ = 'mt-1.5 w-full min-h-11 rounded-champ border border-indigo/20 px-3 text-sm font-normal text-indigo bg-white';
  return (
    <form action={action} className="space-y-2">
      <label className="block max-w-[240px] text-xs font-semibold text-indigo">Démarre le lundi
        <input name="depart" type="date" min={premier} max={dernier} step={7} defaultValue={lundi} className={champ} />
      </label>
      <p className="text-xs text-indigo/60">{aide}</p>
      <button type="submit" disabled={!actif || enCours} className={classe}>
        {enCours ? 'Départ…' : programme ? 'Changer le départ' : libelle}
      </button>
      {!actif && <p className="text-xs text-indigo/60">{pourquoi}</p>}
      <Message etat={etat} />
    </form>
  );
}

export function AnnulerSemaine({ planId, numero }: { planId: string; numero: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(annulerSemaine.bind(null, planId, numero), null);
  return (
    <form action={action} className="space-y-1">
      <button type="submit" disabled={enCours} className="text-sm font-semibold text-teal disabled:opacity-50">
        {enCours ? 'Réécriture…' : 'Annuler les ajustements'}
      </button>
      <Message etat={etat} />
    </form>
  );
}

// Retirer une course de préparation à venir (décision coach du 20/10/2026) : une confirmation, puis le retrait.
export function RetirerCourse({ planId, date, nom }: { planId: string; date: string; nom: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(retirerCourse.bind(null, planId, date), null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <details className="text-xs min-w-0 open:basis-full">
      <summary className="cursor-pointer inline-flex items-center min-h-11 font-semibold text-gris underline underline-offset-2">Retirer</summary>
      <form action={action} className="mt-1 space-y-2">
        <p className="text-gris leading-relaxed">{nom} quitte ta préparation ; dans Nolio, sa course et le rappel de sa fiche partent.</p>
        <button type="submit" disabled={enCours} className="min-h-11 px-4 rounded-champ border border-indigo/25 bg-white text-indigo text-sm font-bold disabled:opacity-50">
          {enCours ? 'Retrait…' : `Retirer ${nom}`}
        </button>
        <Message etat={etat} />
      </form>
    </details>
  );
}

// Modifier une course de préparation à venir (décision coach du 23/10/2026, « tout modifiable ») : le formulaire de
// l'ajout, prérempli.
export function ModifierCourse({ planId, course, sansMode = false }: {
  planId: string; sansMode?: boolean; course: { nom: string; date: string; distance_km: number; dplus_m: number; chrono?: string | null; discipline?: 'trail' | 'route';
    mode?: 'gestion' | 'a_fond' };
}) {
  return (
    <details className="text-xs min-w-0 open:basis-full">
      <summary className="cursor-pointer inline-flex items-center min-h-11 font-semibold text-gris underline underline-offset-2">Modifier</summary>
      <div className="mt-1 pb-2"><AjouterCourse planId={planId} ancienne={course.date} sansMode={sansMode} initial={{ ...course, chrono: course.chrono ?? null }} /></div>
    </details>
  );
}

// « Modifier ma course » (étape 7, lot 2a, décision du coach du 02/12/2026) : la course de son objectif majeur, changée par le coaché sans validation (lib/app/actionsEcriture.ts,
// modifierCourseObjectif) ; sur le modèle de « Modifier » d'une course de préparation. Sur route, la distance est celle du format : ni distance, ni dénivelé.
// essai : la page d'essai (données inventées) ; rien ne s'enregistre.
export function ModifierMaCourse({ planId, course, essai = false }: {
  planId: string; essai?: boolean;
  course: { nom: string; date: string; distance_km: number | string; dplus_m: number | string; dmoins_m?: number | string | null; temps_cible: string; route: boolean };
}) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(modifierCourseObjectif.bind(null, planId), null);
  const [demo, setDemo] = useState<EtatGeste>(null);
  const champ = 'mt-1.5 w-full min-h-11 rounded-champ border border-indigo/20 px-3 text-sm font-normal text-indigo bg-white';
  const libelle = 'block text-xs font-semibold text-indigo';
  return (
    <details className="text-xs min-w-0">
      <summary className="cursor-pointer inline-flex items-center min-h-11 font-semibold text-gris underline underline-offset-2">Modifier ma course</summary>
      <form action={action} onSubmit={essai ? (e) => { e.preventDefault(); setDemo({ ok: false, message: 'Essai : rien ne s’enregistre.' }); } : undefined}
        className="mt-1 pb-2 space-y-3">
        <p className="text-gris leading-relaxed">Le changement compte à partir de ta prochaine semaine écrite ; les semaines déjà dans Nolio restent telles quelles.</p>
        <label className={libelle}>Nom de la course
          <input name="nom" className={champ} maxLength={80} defaultValue={course.nom} />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className={libelle}>Date
            <input name="date" type="date" required className={champ} defaultValue={course.date} />
          </label>
          <label className={libelle}>Chrono visé
            <input name="chrono" required placeholder={course.route ? '0h45' : '5h30'} className={champ} defaultValue={course.temps_cible} />
          </label>
          {!course.route && (
            <>
              <label className={libelle}>Distance (km)
                <input name="distance_km" inputMode="decimal" required className={champ} defaultValue={course.distance_km} />
              </label>
              <label className={libelle}>D+ (m)
                <input name="dplus_m" inputMode="numeric" className={champ} defaultValue={course.dplus_m} />
              </label>
              <label className={libelle}>D− (m)
                <input name="dmoins_m" inputMode="numeric" className={champ} defaultValue={course.dmoins_m ?? undefined} placeholder="comme le D+" />
              </label>
            </>
          )}
        </div>
        <button type="submit" disabled={enCours} className={`${BOUTON} w-full`}>
          {enCours ? 'Enregistrement…' : 'Enregistrer ma course'}
        </button>
        <Message etat={demo ?? etat} />
      </form>
    </details>
  );
}

// initial : une course B de Nolio (lib/app/coursesNolio.ts), à relire avant d'ajouter ; ou la course à modifier
// (ancienne : sa date d'avant).
// sansMode : sous la 9.x, la v1 ne lit pas « Comment tu la cours ? » (CONTRAT_API_CTS.md, `courses_mineures` : la date, le nom, la durée = le chrono visé) : la question n'est pas posée.
export function AjouterCourse({ planId, initial, ancienne, sansMode = false }: {
  planId: string; ancienne?: string; sansMode?: boolean;
  initial?: { nom: string; date: string; distance_km: number | null; dplus_m: number | null; chrono: string | null; discipline?: 'trail' | 'route';
    mode?: 'gestion' | 'a_fond' } | null;
}) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(
    ancienne ? modifierCourse.bind(null, planId, ancienne) : ajouterCourse.bind(null, planId), null);
  // Trail ou route (décision coach du 23/10/2026) ; une course de Nolio qui ressemble à la route s'ouvre en route.
  const [route, setRoute] = useState(initial?.discipline ? initial.discipline === 'route'
    : Boolean(initial && formatRouteDe(initial.distance_km, initial.dplus_m, initial.nom)));
  // En gestion par défaut ; à fond seulement loin de l'objectif, jamais un ultra (CP1, décision coach du 01/11/2026) : le
  // moteur le vérifie.
  const [aFond, setAFond] = useState(initial?.mode === 'a_fond');
  const champ = 'mt-1.5 w-full min-h-11 rounded-champ border border-indigo/20 px-3 text-sm font-normal text-indigo bg-white';
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="discipline" value={route ? 'route' : 'trail'} />
      <input type="hidden" name="mode" value={aFond ? 'a_fond' : 'gestion'} />
      <div role="group" aria-label="Discipline" className="inline-flex p-1 rounded-xl bg-sauge gap-1">
        {([[false, 'Trail'], [true, 'Route']] as const).map(([r, nom]) => (
          <button key={nom} type="button" aria-pressed={route === r} onClick={() => setRoute(r)}
            className={`min-h-10 px-4 rounded-champ text-sm ${route === r ? 'bg-white text-indigo font-bold shadow-sm' : 'text-gris font-semibold'}`}>
            {nom}
          </button>
        ))}
      </div>
      <label className="block text-xs font-semibold text-indigo">Nom de la course
        <input name="nom" className={champ} maxLength={80} placeholder={route ? '10 km de…' : 'Trail de…'} defaultValue={initial?.nom} />
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block text-xs font-semibold text-indigo">Date
          <input name="date" type="date" required className={champ} defaultValue={initial?.date} />
        </label>
        <label className="block text-xs font-semibold text-indigo">Distance (km)
          <input name="distance_km" inputMode="decimal" required className={champ} defaultValue={initial?.distance_km ?? undefined} />
        </label>
        {!route && (
          <label className="block text-xs font-semibold text-indigo">D+ (m)
            <input name="dplus_m" inputMode="numeric" className={champ} defaultValue={initial?.dplus_m ?? undefined} />
          </label>
        )}
        <label className="block text-xs font-semibold text-indigo">Chrono visé
          <input name="chrono" required placeholder={route ? '0h45' : '2h15'} className={champ} defaultValue={initial?.chrono ?? undefined} />
        </label>
      </div>
      {!sansMode && <div className="text-xs font-semibold text-indigo">Comment tu la cours ?
        <div role="group" aria-label="Comment tu la cours" className="mt-1.5 flex p-1 rounded-xl bg-sauge gap-1">
          {([[false, 'En gestion'], [true, 'À fond']] as const).map(([f, nom]) => (
            <button key={nom} type="button" aria-pressed={aFond === f} onClick={() => setAFond(f)}
              className={`flex-1 min-h-10 px-3 rounded-champ text-sm ${aFond === f ? 'bg-white text-indigo font-bold shadow-sm' : 'text-gris font-semibold'}`}>
              {nom}
            </button>
          ))}
        </div>
        <span className="mt-1 block font-normal text-gris">{aFond
          ? 'À fond, pour une course de moins de 3 h : un vrai test, avec une récupération plus longue après.'
          : 'En gestion : environ 7 sur 10, ton objectif reste devant.'}</span>
      </div>}
      {!route && <label className="flex flex-col gap-1.5 text-xs font-semibold text-indigo">{ancienne ? 'Nouvelle trace GPX — facultative' : 'Trace GPX — facultative'}
        <input name="gpx" type="file" accept=".gpx" className="block w-full max-w-full text-sm font-normal text-indigo file:mr-3 file:min-h-10 file:px-3 file:rounded-champ file:border-0 file:bg-sauge file:text-teal-dark file:font-bold" />
        <span className="font-normal text-gris">{ancienne
          ? 'Sans elle, sa trace d’avant est gardée.'
          : 'Avec elle, sa fiche de course montre son profil et ses tronçons.'}</span>
      </label>}
      <button type="submit" disabled={enCours} className={`${BOUTON} w-full`}>
        {enCours ? 'Vérification…' : ancienne ? 'Enregistrer la course' : 'Ajouter la course'}
      </button>
      <Message etat={etat} />
    </form>
  );
}

// L'accord de lecture donné après l'achat (décision coach du 21/10/2026), avec la phrase du questionnaire d'achat ; C18
// (audits du 05/11/2026) : elle dit aussi qu'il montre sa semaine dans l'app. Q4 : le bouton de l'app. demonstration :
// rien ne s'enregistre.
export function DonnerAccord({ planId, demonstration = false }: { planId: string; demonstration?: boolean }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(donnerMonAccord.bind(null, planId), null);
  const [demo, setDemo] = useState<EtatGeste>(null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={action} onSubmit={demonstration ? (e) => { e.preventDefault(); setDemo({ ok: false, message: 'Démonstration : rien ne s’enregistre.' }); } : undefined}
      className="space-y-2">
      <p className="text-t-detail text-gris leading-relaxed">
        {/* La phrase du questionnaire d'achat (PL7, décision coach du 04/11/2026), et C18 : « et voir ma semaine ici ».
            Validé par le coach le 05/11/2026 (1A ; l'ajout). */}
        J’accepte que l’app lise aussi dans Nolio mon RPE, mon ressenti, mon Hooper et la trace de mes séances test
        (distance, FC), pour ajuster mon plan à ma fatigue, en tirer mes repères et voir ma semaine ici. Je peux retirer cet
        accord à tout moment.
      </p>
      <button type="submit" disabled={enCours} className={BOUTON}>
        {enCours ? 'Envoi…' : 'Donner mon accord'}
      </button>
      <Message etat={demo ?? etat} />
    </form>
  );
}

// C1 (audits du 05/11/2026) : un vrai bouton de 44 px, plus un lien rouge de 20 px.
export function RetirerAccord({ planId }: { planId: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(retirerMonAccord.bind(null, planId), null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={action} className="space-y-1">
      <button type="submit" disabled={enCours} className={BOUTON_DANGER}>
        {enCours ? 'Retrait…' : 'Retirer mon accord'}
      </button>
      <Message etat={etat} />
    </form>
  );
}

// Q11 (décision coach du 05/11/2026 au soir, « A ») : la trace GPX de l'objectif, donnée depuis sa fiche de course, avec
// le même champ que pour une course de préparation (lib/app/actionsEcriture.ts, ajouterTraceObjectif). Validé par le coach
// le 05/11/2026 (1A).
export function AjouterTrace({ planId }: { planId: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(ajouterTraceObjectif.bind(null, planId), null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={action} className="space-y-3">
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-indigo">Ajoute la trace de ta course
        <input name="gpx" type="file" accept=".gpx" required className="block w-full max-w-full text-sm font-normal text-indigo file:mr-3 file:min-h-10 file:px-3 file:rounded-champ file:border-0 file:bg-sauge file:text-teal-dark file:font-bold" />
        <span className="font-normal text-gris">Le fichier .gpx du site de la course : sa fiche montre alors son profil et ses tronçons. Ta préparation, elle, ne change pas.</span>
      </label>
      <button type="submit" disabled={enCours} className={BOUTON}>{enCours ? 'Lecture de la trace…' : 'Ajouter la trace'}</button>
      <Message etat={etat} />
    </form>
  );
}

// La semaine en cours pas partie dans Nolio (« À regarder », décision coach du 21/10/2026) : la réécrire et l'envoyer.
export function ReessayerSemaine({ planId }: { planId: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(reessayerLaSemaine.bind(null, planId), null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={action} className="space-y-1">
      <button type="submit" disabled={enCours} className="inline-flex items-center min-h-11 text-t-detail font-bold text-teal disabled:opacity-50">
        {enCours ? 'Envoi…' : 'Réessayer ›'}
      </button>
      <Message etat={etat} />
    </form>
  );
}

// La passe du lundi n'a pas réécrit la semaine : ce qu'elle aurait écrit, à appliquer si le coach le veut (lot 0, 16/11/2026).
export function AppliquerLaSemaineDuLundi({ planId, numero }: { planId: string; numero: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(appliquerLaSemaineDuLundiGeste.bind(null, planId, numero), null);
  if (etat?.ok) return <Message etat={etat} />;
  return (
    <form action={action} className="space-y-1">
      <button type="submit" disabled={enCours} className="inline-flex items-center min-h-11 text-t-detail font-bold text-teal disabled:opacity-50">
        {enCours ? 'Écriture…' : 'Appliquer ce que le moteur aurait écrit ›'}
      </button>
      <Message etat={etat} />
    </form>
  );
}

// E3 (audits du 05/11/2026) : arrêter la préparation d'un acheteur remboursé, après une confirmation ; le remboursement se
// fait dans Stripe.
export function ArreterPreparation({ planId, nom }: { planId: string; nom: string }) {
  const [etat, action, enCours] = useActionState<EtatGeste, FormData>(arreterPreparationRemboursee.bind(null, planId), null);
  if (etat?.ok) return <div className="basis-full"><Message etat={etat} /></div>;
  return (
    <details className="basis-full text-xs">
      <summary className="cursor-pointer inline-flex items-center min-h-11 font-semibold text-gris underline underline-offset-2">Arrêter cette préparation (remboursée)</summary>
      <form action={action} className="mt-1 space-y-2">
        <p className="text-gris leading-relaxed">
          La préparation {/^[aeiouyhàâéèêëîïôûAEIOUYHÀÂÉÈÊÎÔÛ]/.test(nom) ? 'd’' : 'de '}{nom} s’arrête : plus d’invitation ni de séance écrite, ce qui est encore à venir quitte son Nolio,
          et il quitte ton équipe s’il n’y est que pour elle. Le remboursement, lui, se fait dans Stripe.
        </p>
        <button type="submit" disabled={enCours} className="min-h-11 px-3 rounded-lg border border-danger/50 font-bold text-danger disabled:opacity-50">
          {enCours ? 'Arrêt…' : 'Confirmer l’arrêt'}
        </button>
        <Message etat={etat} />
      </form>
    </details>
  );
}
