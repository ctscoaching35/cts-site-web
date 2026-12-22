'use client';

import { useState } from 'react';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { envoyerDemandeCoaching } from '@/lib/app/actionsDemandesCoaching';
import { JOURS, PLAGES, QUESTIONS_COACHING as Q, type ReponsesCoaching } from '@/lib/app/coachingRegles';
import { EXPERIENCES, PHRASE_SOUS_LA_GRILLE, type Experience } from '@/lib/app/profilGratuit';
import { BlocSauge, Bouton, DeuxColonnes } from './habillage/Briques';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from './habillage/Bandeau';
import { Ic } from './habillage/Pieces';

// Les parties du formulaire, dans l'ordre : le sommaire de la colonne de droite (ordinateur).
const PARTIES: [string, string][] = [['01', Q.sections.qui], ['02', Q.sections.experience], ['03', Q.semaine.titre], ['04', Q.objectif.titre],
  ['05', Q.sections.attentes], ['06', Q.sante.titre], ['07', Q.appel.titre]];

// LE FORMULAIRE DE DEMANDE DE COACHING (app gratuite, lot A2 ; maquette « Demander le coaching » du 16/11/2026, questions du
// coach du 16/11/2026). Tous les textes viennent de QUESTIONS_COACHING (lib/app/coachingRegles.ts). Ce que l'app sait déjà
// (l'expérience, les tests, les courses) n'est pas redemandé : le serveur le joint. Le contrôle est refait côté serveur.

type Valeurs = {
  nom: string; naissance: string; ville: string; accord_parental: boolean;
  course_depuis: string; experience_trail: Experience | ''; courses_marquantes: string; objectif_court: string; objectif_moyen: string; objectif_long: string;
  seances: string; volume: string; sortie: string;
  attentes: string;
  consentement_sante: boolean; sante: string;
  telephone: string; moments: string[];
};

// Les valeurs de départ : vides, ou celles de la demande déjà envoyée (la renvoyer la met à jour). Une demande d'avant le 02/12/2026 n'a pas les
// nouvelles réponses (durées, objectifs) : elles restent vides ; ses anciennes réponses ne sont plus posées ni reprises.
function depart(d: Partial<ReponsesCoaching> | null, extra: { sante: string | null; consentement: boolean; telephone: string; moments: string[] }): Valeurs {
  return {
    nom: d?.nom ?? '', naissance: d?.naissance ? String(d.naissance) : '', ville: d?.ville ?? '', accord_parental: Boolean(d?.accord_representant),
    course_depuis: d?.course_depuis ?? '', experience_trail: d?.experience_trail ?? '', courses_marquantes: d?.courses_marquantes ?? '',
    objectif_court: d?.objectif_court ?? '', objectif_moyen: d?.objectif_moyen ?? '', objectif_long: d?.objectif_long ?? '',
    seances: d?.seances ?? '', volume: d?.volume_hebdo_actuel ?? '', sortie: d?.sortie_longue_actuelle ?? '',
    attentes: d?.attentes ?? '',
    consentement_sante: extra.consentement, sante: extra.sante ?? '',
    telephone: extra.telephone, moments: extra.moments,
  };
}

// Une partie du formulaire : un bloc sauge dans la carte (trame, §5), son numéro et son titre en petit titre vert. Son ancre sert au sommaire.
function Section({ n, titre, facultatif, children }: { n: string; titre: string; facultatif?: string; children: React.ReactNode }) {
  return (
    <div id={`partie-${n}`} className="scroll-mt-24">
      <BlocSauge titre={`${n} · ${titre}`} droite={facultatif && <span className={s.mq}>{facultatif}</span>}>
        {children}
      </BlocSauge>
    </div>
  );
}

function Texte({ id, titre, valeur, onChange, aideTexte, type = 'text', inputMode, autoComplete, placeholder, required }: {
  id: string; titre: string; valeur: string; onChange: (v: string) => void; aideTexte?: string; type?: string;
  inputMode?: 'numeric' | 'decimal' | 'tel' | 'text'; autoComplete?: string; placeholder?: string; required?: boolean;
}) {
  return (
    <div className={s.champ}>
      <label htmlFor={id}>{titre}</label>
      <input id={id} type={type} inputMode={inputMode} autoComplete={autoComplete} placeholder={placeholder} required={required}
        value={valeur} onChange={(e) => onChange(e.target.value)} />
      {aideTexte && <p className={s.aide}>{aideTexte}</p>}
    </div>
  );
}

function Zone({ id, titre, valeur, onChange, aideTexte, lignes = 3, max, required }: { id: string; titre: string; valeur: string; onChange: (v: string) => void; aideTexte?: string; lignes?: number; max?: number; required?: boolean }) {
  return (
    <div className={s.champ}>
      <label htmlFor={id}>{titre}</label>
      <textarea id={id} rows={lignes} maxLength={max} required={required} value={valeur} onChange={(e) => onChange(e.target.value)} className={s.saisieLongue} />
      {aideTexte && <p className={s.aide}>{aideTexte}</p>}
    </div>
  );
}

// Un seul choix parmi quelques-uns : des boutons radio, en pastilles de 44 px (le choix en indigo). large : des réponses d'une phrase, l'une sous l'autre.
function Un({ nom, titre, choix, valeur, onChange, large, sous }: { nom: string; titre: string; choix: { cle: string; titre: string }[]; valeur: string; onChange: (v: string) => void; large?: boolean; sous?: string }) {
  return (
    <fieldset className={s.champ}>
      <legend className="mb-1.5">{titre}</legend>
      <div className={large ? 'flex flex-col gap-2' : s.chips}>
        {choix.map((c) => (
          <label key={c.cle} className={large ? clsx(s.choixLong, valeur === c.cle && s.pris) : s.chip}>
            <input type="radio" name={nom} value={c.cle} checked={valeur === c.cle} onChange={() => onChange(c.cle)} className={large ? 'sr-only' : undefined} />
            {c.titre}
          </label>
        ))}
      </div>
      {sous && <p className={s.aide}>{sous}</p>}
    </fieldset>
  );
}

export default function FormulaireCoaching({ experienceConnue, demande, envoyeeLe, email, essai = false }: {
  // essai : la page d'essai à données inventées (app/app/trame/demande) : rien ne part, aucun appel au serveur.
  essai?: boolean; email?: string; experienceConnue: Experience | null;
  demande: { reponses: Partial<ReponsesCoaching>; sante: string | null; consentementSante: boolean; telephone: string; moments: string[] } | null;
  envoyeeLe: string | null;
}) {
  const [v, setV] = useState<Valeurs>(() => depart(demande?.reponses ?? null, {
    sante: demande?.sante ?? null, consentement: demande?.consentementSante ?? false, telephone: demande?.telephone ?? '', moments: demande?.moments ?? [],
  }));
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [envoye, setEnvoye] = useState(false);
  const pose = <K extends keyof Valeurs>(cle: K) => (valeur: Valeurs[K]) => setV((x) => ({ ...x, [cle]: valeur }));
  const titreExperience = EXPERIENCES.map((e) => ({ cle: e.cle, titre: `${e.titre} · ${e.texte}` }));

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    if (essai) {
      setErreur('Essai : rien n’est envoyé.');
      return;
    }
    setEnCours(true);
    const r = await envoyerDemandeCoaching({
      nom: v.nom, naissance: v.naissance, accord_parental: v.accord_parental, ville: v.ville, course_depuis: v.course_depuis, experience_trail: v.experience_trail,
      courses_marquantes: v.courses_marquantes, objectif_court: v.objectif_court, objectif_moyen: v.objectif_moyen, objectif_long: v.objectif_long,
      seances: v.seances, volume_hebdo_actuel: v.volume, sortie_longue_actuelle: v.sortie,
      attentes: v.attentes,
      telephone: v.telephone, moments: v.moments, consentement_sante: v.consentement_sante, sante: v.consentement_sante ? v.sante : '',
    });
    setEnCours(false);
    if (r.ok) {
      setEnvoye(true);
      window.scrollTo({ top: 0 });
    } else setErreur(r.message);
  }

  if (envoye) {
    return (
      <Page className={s.etroite}>
        <Bandeau sousCarte droite={<CoinGratuit cas="gratuit" email={email} />}>
          <Titre titre={Q.apres}><p>{Q.apresSuite}</p></Titre>
        </Bandeau>
        <Corps monte>
          <section className={s.carte} role="status">
            <Bouton href="/app/profil">Retour à mon profil</Bouton>
            <Bouton href="/app/compte" ton="contour">Ma demande, dans mon compte</Bouton>
          </section>
        </Corps>
      </Page>
    );
  }

  return (
    <Page>
      <Bandeau droite={<CoinGratuit cas="gratuit" email={email} />}>
        <Titre surtitre="Le coaching humain · 89 € par mois" titre={Q.titre}>
          <p>{Q.intro}</p>
          <p>{Q.dejaConnu}</p>
        </Titre>
      </Bandeau>
      {/* Le corps des pages (trame, §5) : une seule carte, chaque partie en bloc sauge, le bouton vert au bout ; sur ordinateur, le sommaire
          des parties reste à l'écran dans la colonne de droite. */}
      <Corps>
    <DeuxColonnes colonne={(
      <nav className={clsx(s.liste, 'max-lg:hidden')} aria-label="Les parties de la demande">
        {PARTIES.map(([n, titre]) => <a key={n} href={`#partie-${n}`}><span><b>{n} · {titre}</b></span><Ic p="chevron" /></a>)}
      </nav>
    )}>
    <form onSubmit={envoyer} className={s.carte}>
      {envoyeeLe && <p className="text-t-detail font-semibold text-vert-fonce leading-relaxed">{Q.deja}</p>}

      <Section n="01" titre={Q.sections.qui}>
        <p className={s.aide}>{Q.avantAppel.intro}</p>
        <Texte id="nom" titre={Q.appel.nom} valeur={v.nom} onChange={pose('nom')} autoComplete="name" required />
        <Texte id="naissance" titre={Q.avantAppel.naissance} valeur={v.naissance} onChange={pose('naissance')} inputMode="numeric" placeholder="1988" required />
        {/^\d{4}$/.test(v.naissance.trim()) && new Date().getFullYear() - Number(v.naissance) <= 18 && (
          <label className="flex gap-2.5 items-start text-t-texte text-gris cursor-pointer">
            <input type="checkbox" className="mt-1 w-4 h-4 accent-vert shrink-0" checked={v.accord_parental} onChange={(e) => pose('accord_parental')(e.target.checked)} />
            <span>{Q.avantAppel.accord}</span>
          </label>
        )}
        <Texte id="ville" titre={Q.avantAppel.ville} valeur={v.ville} onChange={pose('ville')} autoComplete="address-level2" required />
      </Section>

      <Section n="02" titre={Q.sections.experience}>
        <Un nom="depuis" titre={Q.avantAppel.depuis} choix={Q.avantAppel.depuisChoix} valeur={v.course_depuis} onChange={pose('course_depuis')} />
        <Zone id="marquantes" titre={Q.avantAppel.marquantes} valeur={v.courses_marquantes} onChange={pose('courses_marquantes')} aideTexte={Q.avantAppel.marquantesAide} />
      </Section>

      <Section n="03" titre={Q.semaine.titre}>
        <Un nom="seances" titre={Q.semaine.seances} choix={Q.semaine.seancesChoix} valeur={v.seances} onChange={pose('seances')} />
        <Texte id="volume" titre={Q.semaine.volume} valeur={v.volume} onChange={pose('volume')} aideTexte={Q.semaine.volumeAide} placeholder="4h30" required />
        <Texte id="sortie" titre={Q.semaine.longue} valeur={v.sortie} onChange={pose('sortie')} aideTexte={Q.semaine.longueAide} placeholder="1h30" required />
      </Section>

      <Section n="04" titre={Q.objectif.titre}>
        <Zone id="court" titre={Q.avantAppel.court} valeur={v.objectif_court} onChange={pose('objectif_court')} aideTexte={Q.avantAppel.courtAide} lignes={2} max={300} required />
        <Zone id="moyen" titre={Q.avantAppel.moyen} valeur={v.objectif_moyen} onChange={pose('objectif_moyen')} aideTexte={Q.avantAppel.termeAide} lignes={2} max={300} />
        <Zone id="long" titre={Q.avantAppel.long} valeur={v.objectif_long} onChange={pose('objectif_long')} aideTexte={Q.avantAppel.termeAide} lignes={2} max={300} />
      </Section>

      <Section n="05" titre={Q.sections.attentes}>
        <Zone id="attentes" titre={Q.avantAppel.attentes} valeur={v.attentes} onChange={pose('attentes')} aideTexte={Q.avantAppel.attentesAide} />
      </Section>

      <Section n="06" titre={Q.sante.titre} facultatif={Q.sante.facultatif}>
        <label className="flex gap-2.5 items-start text-t-texte text-gris cursor-pointer">
          <input type="checkbox" className="mt-1 w-4 h-4 accent-vert shrink-0" checked={v.consentement_sante} onChange={(e) => pose('consentement_sante')(e.target.checked)} />
          <span>{Q.sante.consentement}</span>
        </label>
        {v.consentement_sante
          ? <Zone id="sante" titre={Q.sante.label} valeur={v.sante} onChange={pose('sante')} lignes={4} />
          : <p className={s.aide}>{Q.sante.sansCase}</p>}
      </Section>

      <Section n="07" titre={Q.appel.titre}>
        <Texte id="telephone" titre={Q.appel.telephone} valeur={v.telephone} onChange={pose('telephone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="06 12 34 56 78" required />
        <fieldset className={s.champ}>
          <legend className="mb-1.5">{Q.appel.moments}</legend>
          <div role="group" className="grid grid-cols-[1fr_repeat(3,minmax(0,1fr))] gap-x-2 gap-y-1.5 items-center">
            <span />
            {PLAGES.map((p) => <span key={p.cle} className="text-center text-t-note font-semibold text-gris">{p.titre}</span>)}
            {JOURS.map((j) => (
              <div key={j.cle} className="contents">
                <span className="text-t-texte font-semibold text-indigo">{j.titre}</span>
                {PLAGES.map((p) => {
                  const cle = `${j.cle}_${p.cle}`;
                  const coche = v.moments.includes(cle);
                  return (
                    <label key={cle} className={clsx(s.caseMoment, coche && s.pris)}>
                      <input type="checkbox" className="sr-only" checked={coche} aria-label={`${j.titre} ${p.titre.toLowerCase()}`}
                        onChange={() => pose('moments')(coche ? v.moments.filter((x) => x !== cle) : [...v.moments, cle])} />
                      <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden><path d="M5 12.5 10 17 19 7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          <p className={s.aide}>{Q.appel.momentsAide}</p>
        </fieldset>
      </Section>

        {erreur && <p role="alert" className="text-t-texte text-danger">{erreur}</p>}
        <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>{envoyeeLe ? Q.metAJour : Q.envoyer}</button>
        <p className={s.aide}>{Q.ensuite} {Q.effacement}</p>
    </form>
    </DeuxColonnes>
      </Corps>
    </Page>
  );
}
