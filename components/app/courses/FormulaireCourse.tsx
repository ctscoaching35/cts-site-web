'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { enregistrerDossier } from '@/lib/app/actionsCourses';
import { garderDossierBrouillon, lireBrouillon } from '@/lib/app/brouillonGratuit';
import {
  SAISIE_COURSE_VIDE, allegerReponse, appelerCourseLibre, construireDemande, reperesDuProfil,
  type SaisieCourse,
} from '@/lib/app/courseLibre';
import { calculer, type TestsGratuits } from '@/lib/app/profilGratuit';
import clsx from 'clsx';
import * as Q from '@/lib/questionnairePlan';
import s from '../habillage/habillage.module.css';
import { Ic } from '../habillage/Pieces';
import SelecteurDate from '../habillage/SelecteurDate';
import { Bandeau, Corps, Page, Titre } from '../habillage/Bandeau';
import { BlocSauge, TitreSection } from '../habillage/Briques';
import { CourseExemple, MarqueExemple } from '../Exemples';

// La nouvelle course (maquette « Course » validée le 16/11/2026) : sa trace GPX, ou sa distance et son D+ ; sa date ; le temps visé.
// Le navigateur appelle le moteur directement (la trace peut dépasser les 4,5 Mo que le serveur du site relaie ; le moteur ne
// garde rien). Les repères viennent du profil : un compte gratuit, celui qu'il a gardé (la FC seulement avec son accord) ; un
// visiteur, ce qu'il a sous les yeux dans l'onglet (sa vitesse critique seulement : la FC ne part jamais pour lui).
// Le fichier GPX n'est conservé nulle part : lu, envoyé au moteur, oublié.
const TAILLE_MAX_GPX = 10 * 1024 * 1024;
// Le refus d'une trace trop lourde : la phrase du moteur (AF.1), dite avant l'envoi.
const TRACE_TROP_LOURDE = 'Ta trace GPX est trop lourde : exporte-la de nouveau, sans les points inutiles.';

export type ProfilDeLaCourse = { tests: TestsGratuits; avecFc: boolean };

// depart : la course du calendrier dont on crée la fiche sur place (maquette v5, écran 5) : ce qui est connu est coché, le
// reste se remplit. demonstration : la démonstration locale n'appelle pas le moteur, elle mène à la fiche d'exemple.
export default function FormulaireCourse({ compte, profil, depart = null, demonstration = null }: {
  compte: boolean; profil: ProfilDeLaCourse | null;
  depart?: { nom: string; date: string; resume: string; distance: string; dplus: string } | null;
  demonstration?: string | null;
}) {
  const router = useRouter();
  const [saisie, setSaisie] = useState<SaisieCourse>(depart
    ? { ...SAISIE_COURSE_VIDE, nom: depart.nom, date: depart.date, distance: depart.distance, dplus: depart.dplus }
    : SAISIE_COURSE_VIDE);
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  // Le profil d'un visiteur : lu dans l'onglet, une fois la page chargée.
  const [vu, setVu] = useState<ProfilDeLaCourse | null>(profil);
  useEffect(() => {
    if (compte) return;
    const b = lireBrouillon();
    const c = b ? calculer(b, '') : null;
    setVu({ tests: c?.ok ? c.tests : {}, avecFc: false });
  }, [compte]);

  const reperes = vu ? reperesDuProfil(vu.tests, vu.avecFc) : null;
  const champ = (cle: keyof SaisieCourse) => (e: React.ChangeEvent<HTMLInputElement>) => setSaisie((s) => ({ ...s, [cle]: e.target.value }));
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    if (demonstration) { router.push(demonstration); return; }
    if (!saisie.date) { setErreur('Choisis la date de ta course.'); return; }
    if (fichier && fichier.size > TAILLE_MAX_GPX) { setErreur(TRACE_TROP_LOURDE); return; }
    setEnCours(true);
    const demande = construireDemande(saisie, { reperes });
    const r = await appelerCourseLibre(demande, fichier);
    if (!r.ok) { setErreur(r.message); setEnCours(false); return; }
    // Ce qui se range : la réponse allégée, et ce qui est parti (jamais le fichier).
    const dossier = { entrees: { ...demande, trace: Boolean(fichier) }, reponse: allegerReponse(r.reponse), strategie: null };
    if (compte) {
      const s = await enregistrerDossier(dossier);
      if (!s.ok || !s.id) { setErreur(s.message || 'L’enregistrement n’a pas abouti. Réessaie dans un moment.'); setEnCours(false); return; }
      router.push(`/app/courses/${s.id}`);
      return;
    }
    // Un visiteur : son dossier tient le temps de l'onglet. Sans stockage (navigation privée stricte), il ne peut pas se garder.
    if (!garderDossierBrouillon(dossier)) { setErreur('Ce navigateur ne laisse rien garder le temps de la visite : le dossier ne peut pas s’afficher.'); setEnCours(false); return; }
    router.push('/app/courses/ici');
  }

  // Les trois aides du temps visé sont celles du questionnaire du plan (lib/questionnairePlan.ts) : mêmes calculs, mêmes mots.
  const [ref, setRef] = useState({ km: '', dplus: '', h: '', min: '' });
  const champRef = (cle: keyof typeof ref) => (e: React.ChangeEvent<HTMLInputElement>) => setRef((r) => ({ ...r, [cle]: e.target.value }));
  const keCourse = Q.kmEffort(saisie.distance, saisie.dplus);
  const chronos = keCourse ? Q.quatreChronos(keCourse) : null;
  const chronoRef = Q.chronoDepuisReference({ km: saisie.distance, dplus: saisie.dplus, refKm: ref.km, refDplus: ref.dplus, refHeures: ref.h, refMinutes: ref.min } as never);
  const ecrire = (t: number) => { const c = Q.champsDuChrono(t); return `${c.heures}h${c.minutes.padStart(2, '0')}`; };
  const prendre = (t: number) => setSaisie((x) => ({ ...x, temps: ecrire(t) }));
  // Le repli du questionnaire du plan (components/plan/QuestionnairePlan.tsx, « Repli ») : même encadré, même chevron.
  const repli = (titre: string, contenu: React.ReactNode) => (
    <details className="group rounded-bloc border border-bord-champ bg-blanc">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-bloc px-4 py-2 text-t-detail font-semibold text-indigo [&::-webkit-details-marker]:hidden">
        {titre}
        <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-gris transition-transform group-open:rotate-180"><path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="flex flex-col gap-3 border-t border-bord px-4 py-3">{contenu}</div>
    </details>
  );
  const aideCls = 'text-t-detail text-gris leading-relaxed';
  const champTemps = (
    <>
      <label className={s.champ}>
        {/* Sur la page d'une course, le bloc porte déjà ce titre : le libellé reste pour les lecteurs d'écran. */}
        <span className={depart ? 'sr-only' : undefined}>Temps visé</span>
        <input required value={saisie.temps} onChange={champ('temps')} placeholder="2h15" autoComplete="off" inputMode="text" />
      </label>
      <p className={s.aide}>Écris-le comme 5h30, 5:30 ou 90 min.</p>
      <div className="flex flex-col gap-2">
        <p className={aideCls}>Tu ne sais pas ? Trois façons de l’estimer.</p>
        {repli('Une course récente proche', (
          <>
            <p className={aideCls}>Au plus le double de ta course en km-effort (km + D+ / 100).</p>
            <div className={s.deux}>
              <label className={s.champ}>km<input inputMode="decimal" value={ref.km} onChange={champRef('km')} /></label>
              <label className={s.champ}>m D+<input inputMode="numeric" value={ref.dplus} onChange={champRef('dplus')} /></label>
              <label className={s.champ}>h<input inputMode="numeric" value={ref.h} onChange={champRef('h')} /></label>
              <label className={s.champ}>min<input inputMode="numeric" value={ref.min} onChange={champRef('min')} /></label>
            </div>
            {chronoRef !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-t-texte text-encre">Sur ta course : <b className="text-indigo">{Q.hm(chronoRef)}</b></p>
                <button type="button" className="min-h-11 cursor-pointer rounded-bouton border border-bord-champ bg-blanc px-4 py-2 text-t-detail font-semibold text-indigo transition-colors" onClick={() => prendre(chronoRef)}>Reprendre ce temps</button>
              </div>
            )}
          </>
        ))}
        {repli('Choisir ton allure', chronos ? (
          <div className="flex flex-col gap-2">
            {chronos.map((t, i) => {
              const choisi = saisie.temps === ecrire(t);
              return (
                <button key={Q.NIVEAUX_CHRONO[i]} type="button" aria-pressed={choisi} onClick={() => prendre(t)}
                  className={clsx('flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-bloc border px-4 py-3 text-left text-t-texte text-encre transition-colors',
                    choisi ? 'border-vert bg-sauge-clair ring-1 ring-vert' : 'border-bord-champ bg-blanc')}>
                  <span>{Q.NIVEAUX_CHRONO[i]}</span>
                  <b className="shrink-0 text-indigo">{Q.hm(t)}</b>
                </button>
              );
            })}
          </div>
        ) : <p className={aideCls}>Indique d’abord les km et le D+ de ta course.</p>)}
        {repli('Regarder du côté de l’ITRA', (
          <p className={aideCls}>
            Compare ta cote ITRA à celles des coureurs des éditions précédentes, et regarde leurs temps.{' '}
            <a href="https://itra.run" target="_blank" rel="noopener" className="font-bold text-vert underline underline-offset-2">itra.run</a>
          </p>
        ))}
      </div>
    </>
  );
  // À la souris : le fichier peut aussi être déposé sur le bouton (sans cela, le navigateur l'ouvre et la saisie est perdue).
  const deposer = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!/\.gpx$/i.test(f.name)) { setErreur('Ce fichier n’est pas une trace .gpx.'); return; }
    setFichier(f);
    setErreur('');
  };
  const champTrace = (
    <>
      <label className={clsx(s.btn, s.contour, s.depot, 'cursor-pointer text-center')} onDragOver={(e) => e.preventDefault()} onDrop={deposer}>
        <input type="file" accept=".gpx,application/gpx+xml" className="sr-only"
          onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setErreur(''); }} />
        {fichier ? fichier.name : 'Choisir la trace GPX'}
      </label>
      <p className={s.aide}>
        Le fichier .gpx de l’organisateur, ou exporté de ta montre. Il sert à établir le profil de la course, puis seul le résultat est gardé, jamais le fichier.
      </p>
    </>
  );
  const champsMesure = (
    <>
      <div className={s.deux}>
        <label className={s.champ}>
          Distance · km
          <input inputMode="decimal" value={saisie.distance} onChange={champ('distance')} placeholder={fichier ? 'selon la trace' : '18'} required={!fichier} />
        </label>
        <label className={s.champ}>
          D+ · m
          <input inputMode="numeric" value={saisie.dplus} onChange={champ('dplus')} placeholder={fichier ? 'selon la trace' : '540'} required={!fichier} />
        </label>
      </div>
      {fichier && <p className={s.aide}>Avec une trace, laisse ces deux cases vides : elle donne la distance et le dénivelé. Remplies, elles font foi.</p>}
    </>
  );
  const texteReperes = reperes ? (
    <>
      Ton profil donne tes repères : la fiche s’en sert pour tes zones.
      {!compte && (
        <>{' '}Sans compte, seule ta vitesse critique compte. Avec un compte gratuit, la fiche ajoute tes FC de seuil, et tes tests restent gardés.{' '}
          <Link href="/app/me-connecter" className={s.enLigne}>Créer mon compte ›</Link></>
      )}
    </>
  ) : (
    <>
      Sans test, la fiche n’a pas de zones : elle se lit sans tes FC ni tes allures.{' '}
      <Link href="/app/profil?test=1" className={s.enLigne}>Faire un test ›</Link>
    </>
  );
  const fin = (
    <>
      {erreur && <p role="alert" className={s.err}>{erreur}</p>}
      <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>{enCours ? 'La fiche se prépare…' : depart ? 'Créer sa fiche' : 'Créer la fiche'}</button>
      <p className={s.aide}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
    </>
  );

  // Le corps des pages (§5) : une seule carte, ses groupes en blocs sauge, les champs blancs, un point ambre sur ce qu'il faut remplir.
  const blocTrace = (avecMesure: boolean) => (
    <BlocSauge titre="Sa trace GPX" droite={depart ? <span className={s.mq}>facultative</span> : null}>
      {champTrace}
      {avecMesure && champsMesure}
    </BlocSauge>
  );
  const blocReperes = <BlocSauge titre="Tes repères"><p>{texteReperes}</p></BlocSauge>;

  if (depart) {
    const connue = Boolean(depart.distance && depart.dplus);
    return (
      <>
        <TitreSection titre="Sa fiche" />
        <form onSubmit={valider} className={s.carte}>
          <b className={s.cH}>Pour créer sa fiche</b>
          <p className={s.cP}>Le reste vient de ton calendrier. Ajoute ce qui sert à la fiche : elle se crée tout de suite. Rien ne presse, ta course reste dans ton calendrier sans elle.</p>
          <ul className={s.reste}>
            <li><span className={s.co}><Ic p="coche" taille="xs" /></span><div><b>Son nom et sa date</b><small>{depart.resume}</small></div></li>
            {connue && (
              <li>
                <span className={s.co}><Ic p="coche" taille="xs" /></span>
                <div><b>Sa distance et son dénivelé</b><small>{depart.distance.replace('.', ',')} km · {depart.dplus} m D+</small></div>
              </li>
            )}
          </ul>
          {!connue && <BlocSauge titre="Sa distance et son dénivelé">{champsMesure}</BlocSauge>}
          <BlocSauge titre="Ton temps visé">{champTemps}</BlocSauge>
          {blocTrace(false)}
          {blocReperes}
          {fin}
        </form>
      </>
    );
  }

  return (
    <Page className={s.etroite}>
      <Bandeau retour={{ href: '/app/courses', libelle: 'Tes courses' }}>
        <Titre surtitre="Comprendre ta course" titre="Une nouvelle course">
          <p>Sa trace GPX fait toute la fiche : profil, pentes, type de course. Sans trace, la fiche part du dénivelé total.</p>
        </Titre>
      </Bandeau>
      <Corps>
        <form onSubmit={valider} className={s.carte}>
          <label className={s.champ}>Nom de la course<input maxLength={120} value={saisie.nom} onChange={champ('nom')} placeholder="Trail de la Côte sauvage" autoComplete="off" /></label>
          <label className={s.champ}>Date<SelecteurDate requis min={aujourdhui} valeur={saisie.date} onValeur={(v) => setSaisie((x) => ({ ...x, date: v }))} /></label>
          {champTemps}
          {blocTrace(true)}
          {blocReperes}
          {fin}
        </form>
        {/* Retouche 3 du coach (05/12/2026) : la trame de la fiche, rubrique par rubrique, avec ce qu'il faut entrer pour la remplir ;
            chaque rubrique se coche dès que sa valeur est là. Dessous, le profil d'une course d'exemple. */}
        <TitreSection titre="Ce que ta fiche contient" />
        <section className={s.carte}>
          <p className={s.cP}>Sa trame, rubrique par rubrique : chacune se remplit avec ce que tu entres ici.</p>
          <ul className={s.points}>
            <Rubrique no={1} prete={Boolean(fichier)} titre="Le profil de la course et ses pentes"
              texte="Avec sa trace GPX : l’altitude au fil des kilomètres, chaque portion colorée selon sa pente." />
            <Rubrique no={2} prete={Boolean(fichier) || Boolean(saisie.distance.trim() && saisie.dplus.trim())} titre="Le type de ta course"
              texte="Avec sa trace, ou sa distance et son D+ : son dénivelé par kilomètre, et ce qu’elle demande à ton corps." />
            <Rubrique no={3} prete={Boolean(saisie.temps.trim())} titre="Ton effort le jour J"
              texte="Avec ton temps visé : l’effort à tenir selon le terrain, sur le plat, en côte et en descente." />
            <Rubrique no={4} prete={Boolean(reperes)} titre="Tes FC et tes allures"
              texte="Avec tes tests : tes zones dans la fiche. Sans test, elle se lit sans tes FC ni tes allures." />
            <Rubrique no={5} prete={false} titre="Ta nutrition en course"
              texte="Une fois la fiche créée, avec son calculateur : glucides, boisson, sodium et caféine, heure par heure." />
          </ul>
          <BlocSauge titre="Le profil d’une course" droite={<MarqueExemple />}><CourseExemple /></BlocSauge>
        </section>
      </Corps>
    </Page>
  );
}

// Une rubrique de la trame de la fiche : son numéro, puis la coche dès que ce qui la remplit est entré.
function Rubrique({ no, prete, titre, texte }: { no: number; prete: boolean; titre: string; texte: string }) {
  return (
    <li>
      <span className={s.rondP}>{prete ? <Ic p="coche" taille="m" /> : no}</span>
      <div><b>{titre}</b><span className={s.t}>{texte}</span></div>
    </li>
  );
}
