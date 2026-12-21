'use client';

import { useState } from 'react';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic } from '../habillage/Pieces';
import ChampTemps from './ChampTemps';
import type { ProfilDeLaCourse } from './FormulaireCourse';
import { enregistrerDossier, modifierDossier } from '@/lib/app/actionsCourses';
import {
  allegerReponse, appelerCourseLibre, construireDemande, reperesDuProfil, type Dossier, type EntreesDossier, type ReponseCourseLibre,
  type SaisieCourse,
} from '@/lib/app/courseLibre';
import { aUneTrace, memeParcours, recalculerFiche, saisieDeLaFiche } from '@/lib/app/ficheRecalcul';

// Compléter la fiche depuis la page de la course (maquette validée par le coach le 21/12/2026) : chaque module vide ouvre
// son formulaire sur place, et chaque information ajoutée recalcule la fiche (le moteur la récrit à chaque appel).
// Sans temps visé, le moteur n'écrit pas de fiche : la distance et le D+ se rangent alors dans le calendrier, et la trace
// choisie attend le temps visé (le fichier n'est gardé nulle part : lu, envoyé au moteur, oublié).
const TAILLE_MAX_GPX = 10 * 1024 * 1024;
const TRACE_TROP_LOURDE = 'Ta trace GPX est trop lourde : exporte-la de nouveau, sans les points inutiles.';
const ECHEC = 'L’enregistrement n’a pas abouti. Réessaie dans un moment.';
const DEMONSTRATION = 'Démonstration : rien ne s’enregistre ici.';

export type FicheMaj = { entrees: EntreesDossier; reponse: ReponseCourseLibre };
type Issue = { ok: true; maj: FicheMaj | null } | { ok: false; message: string };

// La fiche existe : elle est recalculée et remplacée. Elle n'existe pas : elle est créée, et le calendrier la rattache.
async function ecrire(dossier: Dossier | null, saisie: SaisieCourse, profil: ProfilDeLaCourse | null, fichier: File | null): Promise<Issue> {
  if (fichier && fichier.size > TAILLE_MAX_GPX) return { ok: false, message: TRACE_TROP_LOURDE };
  const reperes = profil ? reperesDuProfil(profil.tests, profil.avecFc) : null;
  if (dossier?.id) {
    const r = await recalculerFiche(dossier, saisie, reperes, fichier);
    if (!r.ok) return r;
    const m = await modifierDossier(String(dossier.id), { entrees: r.entrees, reponse: r.reponse }).catch(() => ({ ok: false, message: ECHEC }));
    return m.ok ? { ok: true, maj: { entrees: r.entrees, reponse: r.reponse } } : { ok: false, message: m.message };
  }
  const demande = construireDemande(saisie, { reperes });
  const r = await appelerCourseLibre(demande, fichier);
  if (!r.ok) return r;
  const g = await enregistrerDossier({ entrees: { ...demande, trace: Boolean(fichier) }, reponse: allegerReponse(r.reponse), strategie: null })
    .catch(() => ({ ok: false, message: ECHEC, id: undefined }));
  return g.ok && g.id ? { ok: true, maj: null } : { ok: false, message: g.message || ECHEC };
}

type Commun = {
  // La course du calendrier : son nom et sa date vont à la fiche ; sa distance et son D+ tels qu'on les connaît.
  course: { nom: string; date: string; distance: string; dplus: string };
  dossier: Dossier | null; profil: ProfilDeLaCourse | null; demonstration: boolean;
  // La trace choisie, tenue par la page tant que le temps visé manque.
  fichier: File | null; setFichier: (f: File | null) => void;
  // La fiche vient d'être écrite : la page se met à jour.
  apres: (maj: FicheMaj | null) => void;
};

function Depot({ fichier, setFichier, libelle, setErreur }: { fichier: File | null; setFichier: (f: File | null) => void; libelle: string; setErreur: (m: string) => void }) {
  // À la souris : le fichier peut aussi être déposé sur le bouton (sans cela, le navigateur l'ouvre et la saisie est perdue).
  const deposer = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!/\.gpx$/i.test(f.name)) { setErreur('Ce fichier n’est pas une trace .gpx.'); return; }
    setFichier(f);
    setErreur('');
  };
  return (
    <label className={clsx(s.btn, s.contour, s.depot, 'cursor-pointer text-center')} onDragOver={(e) => e.preventDefault()} onDrop={deposer}>
      <input type="file" accept=".gpx,application/gpx+xml" className="sr-only" onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setErreur(''); }} />
      <Ic p="fiche" taille="s" />{fichier ? fichier.name : libelle}
    </label>
  );
}

// Le parcours : la distance et le D+, ou la trace GPX qui donne les deux. garderMesure : ranger la distance et le D+ dans le
// calendrier quand la fiche n'existe pas encore (une seule source : la course du calendrier, que la fiche suit ensuite).
export function FormParcours({ course, dossier, profil, demonstration, fichier, setFichier, apres, garderMesure }: Commun & {
  garderMesure: (distance: string, dplus: string) => Promise<string | null>;
}) {
  const [distance, setDistance] = useState(dossier ? saisieDeLaFiche(dossier).distance : course.distance.replace('.', ','));
  const [dplus, setDplus] = useState(dossier ? saisieDeLaFiche(dossier).dplus : course.dplus);
  const [erreur, setErreur] = useState('');
  const [note, setNote] = useState('');
  const [enCours, setEnCours] = useState(false);
  const trace = dossier ? Boolean(aUneTrace(dossier)) : false;
  const saisie: SaisieCourse | null = dossier ? { ...saisieDeLaFiche(dossier), distance, dplus } : null;

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur(''); setNote('');
    if (fichier && fichier.size > TAILLE_MAX_GPX) { setErreur(TRACE_TROP_LOURDE); return; }
    const mesure = Boolean(distance.trim() && dplus.trim());
    if (!mesure && !fichier) { setErreur('Donne la distance et le D+ de ta course, ou ajoute sa trace GPX.'); return; }
    setEnCours(true);
    if (saisie) {
      if (demonstration) { setNote(DEMONSTRATION); setEnCours(false); return; }
      const r = await ecrire(dossier, saisie, profil, fichier);
      setEnCours(false);
      if (!r.ok) { setErreur(r.message); return; }
      setFichier(null);
      apres(r.maj);
      return;
    }
    // Pas encore de fiche : la distance et le D+ vont au calendrier ; la trace attend le temps visé.
    const refus = mesure ? await garderMesure(distance, dplus) : null;
    setEnCours(false);
    if (refus) { setErreur(refus); return; }
    if (fichier) setNote('Ta trace est prête. Elle sera lue dès que tu choisis ton temps visé, dans « Effort » : garde cette page ouverte d’ici là.');
  }

  return (
    <form onSubmit={valider} noValidate>
      <div className={s.deux}>
        <label className={s.champ}>Distance · km<input inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} placeholder={fichier ? 'selon la trace' : ''} /></label>
        <label className={s.champ}>D+ · m<input inputMode="numeric" value={dplus} onChange={(e) => setDplus(e.target.value)} placeholder={fichier ? 'selon la trace' : ''} /></label>
      </div>
      <p className={s.modOu}>ou</p>
      <Depot fichier={fichier} setFichier={setFichier} setErreur={setErreur} libelle={trace ? 'Remplacer la trace GPX' : 'Ajouter la trace GPX'} />
      <p className={s.aide}>
        Le fichier .gpx de l’organisateur, ou exporté de ta montre. Avec une trace, laisse les deux cases vides : elle donne la distance et le
        dénivelé. Seul le résultat est gardé, jamais le fichier.
      </p>
      {saisie && trace && !fichier && !memeParcours(dossier!.reponse, saisie) && (
        <p className={s.modNote} role="alert">Tu changes la distance ou le dénivelé : redonne ta trace GPX, sinon le profil sera retiré.</p>
      )}
      {note && <p className={s.modNote} role="status">{note}</p>}
      {erreur && <p className={s.err} role="alert">{erreur}</p>}
      <button type="submit" className={clsx(s.btn, s.indigo, s.press)} disabled={enCours}>{enCours ? 'Ta fiche se met à jour…' : 'Enregistrer'}</button>
    </form>
  );
}

// Le temps visé, avec ses trois aides. Il crée la fiche (avec la distance et le D+, ou la trace) ou la recalcule.
export function FormTemps({ course, dossier, profil, demonstration, fichier, setFichier, apres }: Commun) {
  const depart = dossier?.entrees.temps_cible ?? '';
  const [temps, setTemps] = useState(depart);
  const [erreur, setErreur] = useState('');
  const [note, setNote] = useState('');
  const [enCours, setEnCours] = useState(false);
  const mesure = dossier ? saisieDeLaFiche(dossier) : course;

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur(''); setNote('');
    if (!temps.trim()) { setErreur('Écris ton temps visé, comme 5h30, 5:30 ou 90 min.'); return; }
    if (!dossier && !fichier && !(course.distance.trim() && course.dplus.trim())) {
      setErreur('Donne d’abord la distance et le D+ de ta course, ou sa trace GPX, dans « Parcours ».');
      return;
    }
    if (demonstration) { setNote(DEMONSTRATION); return; }
    setEnCours(true);
    const saisie: SaisieCourse = dossier ? { ...saisieDeLaFiche(dossier), temps }
      : { nom: course.nom, date: course.date, temps, distance: course.distance, dplus: course.dplus };
    const r = await ecrire(dossier, saisie, profil, dossier ? null : fichier);
    setEnCours(false);
    if (!r.ok) { setErreur(r.message); return; }
    setFichier(null);
    apres(r.maj);
  }

  return (
    <form onSubmit={valider} noValidate>
      <ChampTemps temps={temps} onTemps={setTemps} distance={mesure.distance} dplus={mesure.dplus} sansLibelle />
      {!dossier && fichier && <p className={s.aide}>Ta trace {fichier.name} sera lue avec ce temps.</p>}
      {dossier?.strategie && temps !== depart && <p className={s.modNote}>Ton temps visé change : pense à revoir ta stratégie de nutrition.</p>}
      {note && <p className={s.modNote} role="status">{note}</p>}
      {erreur && <p className={s.err} role="alert">{erreur}</p>}
      <button type="submit" className={clsx(s.btn, s.indigo, s.press)} disabled={enCours}>{enCours ? 'Ta fiche se met à jour…' : 'Enregistrer'}</button>
      <p className={s.aide}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
    </form>
  );
}
