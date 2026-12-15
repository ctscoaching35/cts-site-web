'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic } from '../habillage/Pieces';
import SelecteurDate from '../habillage/SelecteurDate';
import { TitreSection } from '../habillage/Briques';
import { modifierDossier } from '@/lib/app/actionsCourses';
import { reperesDuProfil, type Dossier, type SaisieCourse } from '@/lib/app/courseLibre';
import { aUneTrace, memeParcours, recalculerFiche, saisieDeLaFiche } from '@/lib/app/ficheRecalcul';
import type { ProfilDeLaCourse } from './FormulaireCourse';

// « Ta fiche se construit » (maquette validée par le coach le 14/12/2026) : ce que la fiche contient, ce qui lui manque, et
// de quoi tout modifier à tout moment. La trace part droit au moteur, comme à la création ; le fichier n'est gardé nulle part.
const TAILLE_MAX_GPX = 10 * 1024 * 1024;

export default function ModifierFiche({ dossier, profil, profilHref, nutritionHref, demonstration = false }: {
  dossier: Dossier; profil: ProfilDeLaCourse | null; profilHref: string; nutritionHref: string; demonstration?: boolean;
}) {
  const router = useRouter();
  const depart = saisieDeLaFiche(dossier);
  const [saisie, setSaisie] = useState<SaisieCourse>(depart);
  const [fichier, setFichier] = useState<File | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const champ = (cle: keyof SaisieCourse) => (e: React.ChangeEvent<HTMLInputElement>) => setSaisie((x) => ({ ...x, [cle]: e.target.value }));

  const c = dossier.reponse.course;
  const trace = aUneTrace(dossier);
  const reperes = Boolean(dossier.entrees.reperes) && Boolean(dossier.reponse.zones);
  const manque = dossier.reponse.zones?.manque?.length ?? 0;
  const nutrition = Boolean(dossier.strategie);
  const faits = [true, true, trace, reperes, nutrition].filter(Boolean).length;

  const ouvrir = () => { setSaisie(depart); setFichier(null); setErreur(''); setOuvert(true); };

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    if (demonstration) { setOuvert(false); return; }
    if (fichier && fichier.size > TAILLE_MAX_GPX) { setErreur('Ta trace GPX est trop lourde : exporte-la de nouveau, sans les points inutiles.'); return; }
    setEnCours(true);
    const r = await recalculerFiche(dossier, saisie, profil ? reperesDuProfil(profil.tests, profil.avecFc) : null, fichier);
    if (!r.ok) { setErreur(r.message); setEnCours(false); return; }
    const m = await modifierDossier(String(dossier.id), { entrees: r.entrees, reponse: r.reponse })
      .catch(() => ({ ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' }));
    setEnCours(false);
    if (!m.ok) { setErreur(m.message); return; }
    setOuvert(false);
    router.refresh();
  }

  const ligne = (fait: boolean, titre: string, detail: string, geste: React.ReactNode) => (
    <li className="flex items-center gap-3 py-3 border-t border-bord first:border-t-0">
      <span aria-hidden="true" className={clsx('grid place-items-center h-6 w-6 rounded-full border shrink-0', fait ? 'bg-indigo text-white border-indigo' : 'border-bord')}>
        {fait ? <Ic p="coche" taille="xs" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-indigo">{titre}<span className="sr-only">{fait ? ' : fait' : ' : à compléter'}</span></b>
        <span className="block text-t-note text-gris leading-snug">{detail}</span>
      </span>
      {geste}
    </li>
  );
  const bouton = (libelle: string) => <button type="button" className={clsx(s.lienT, 'shrink-0')} onClick={ouvrir}>{libelle}</button>;
  const lien = (href: string, libelle: string) => <Link href={href} className={clsx(s.lienT, 'shrink-0')}>{libelle}</Link>;

  return (
    <div className={s.groupe}>
      <TitreSection titre="Ta fiche se construit" droite={<span className={s.mq}>{faits} sur 5</span>} />
      <section className={s.carte}>
        <ul className="px-1">
          {ligne(true, 'La course', `${String(c.distance_km).replace('.', ',')} km · ${Math.round(c.dplus_m)} m de D+`, bouton('Modifier'))}
          {ligne(true, 'Ton temps visé', c.temps_cible, bouton('Modifier'))}
          {ligne(trace, 'La trace GPX', trace ? 'Profil et pentes établis.' : 'Pour le profil et les pentes.', bouton(trace ? 'Remplacer' : 'Ajouter'))}
          {ligne(reperes, 'Tes repères', reperes ? 'Tes zones suivent tes derniers tests.' : 'Pour tes zones en FC et en allure.',
            lien(profilHref, reperes ? (manque ? 'Compléter' : 'Voir') : 'Faire un test'))}
          {ligne(nutrition, 'Ta nutrition', nutrition ? 'Ta stratégie est gardée.' : 'Glucides et boisson, heure par heure.',
            lien(nutritionHref, nutrition ? 'Modifier' : 'Régler'))}
        </ul>
        {ouvert && (
          <form onSubmit={valider} className={clsx(s.formFiche, 'mt-2 border-t border-bord pt-4')}>
            <label className={s.champ}>Nom de la course<input value={saisie.nom} onChange={champ('nom')} maxLength={120} /></label>
            <label className={s.champ}>Date
              <SelecteurDate type="date" valeur={saisie.date} onValeur={(d) => setSaisie((x) => ({ ...x, date: d }))} />
            </label>
            <label className={s.champ}>Temps visé<input required value={saisie.temps} onChange={champ('temps')} placeholder="2h15" autoComplete="off" /></label>
            <div className={s.deux}>
              <label className={s.champ}>Distance · km<input inputMode="decimal" required={!fichier} value={saisie.distance} onChange={champ('distance')} /></label>
              <label className={s.champ}>D+ · m<input inputMode="numeric" required={!fichier} value={saisie.dplus} onChange={champ('dplus')} /></label>
            </div>
            <label className={clsx(s.btn, s.contour, s.depot, 'cursor-pointer text-center')}>
              <input type="file" accept=".gpx,application/gpx+xml" className="sr-only" onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setErreur(''); }} />
              {fichier ? fichier.name : trace ? 'Remplacer la trace GPX' : 'Ajouter la trace GPX'}
            </label>
            {trace && !fichier && !memeParcours(dossier.reponse, saisie) && (
              <p className={s.aide} role="alert">Tu changes la distance ou le dénivelé : redonne ta trace GPX, sinon le profil sera retiré.</p>
            )}
            {nutrition && saisie.temps !== depart.temps && <p className={s.aide}>Ton temps visé change : pense à revoir ta stratégie de nutrition.</p>}
            {erreur && <p className={s.err} role="alert">{erreur}</p>}
            <button type="submit" className={clsx(s.btn, s.indigo, s.press)} disabled={enCours}>{enCours ? 'Ta fiche se met à jour…' : 'Enregistrer'}</button>
            <button type="button" className={s.lienDiscret} onClick={() => setOuvert(false)}>Annuler</button>
          </form>
        )}
      </section>
    </div>
  );
}
