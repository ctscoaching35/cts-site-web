/**
 * Le haut du Profil d'un coaché (et d'un acheteur), avec la même hiérarchie que la carte d'identité du compte gratuit
 * (retour du coach du 01/12/2026) : le style de coureur, le curseur, les trois repères ; puis ce que la préparation en
 * fait, replié. Les règles et les textes sont ceux d'avant (lib/app/zones.ts, components/app/ZonesEtStyle.tsx).
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';
import { STYLE_SANS_TEST } from './ZonesEtStyle';
import { Carte, Surtitre } from './Ui';
import type { CleTest } from '@/lib/app/plan';
import { allure, conseilsV1, profilCoureur, STYLE_SANS_TEST_V1, type PreparationV1, type Profil } from '@/lib/app/zones';

// saisie : « Tes tests » (null sans zones) ; un repère « à tester » ouvre son test. phrase : à quoi servent les repères.
// niveau : « h2 » quand la carte n'est plus dans le bandeau (profil à compléter : le titre de la page est alors celui du bandeau).
export function CarteIdentite({ profil, saisie, v1, phrase, niveau: Titre = 'h1' }: {
  profil: Profil; saisie: string | null; v1: PreparationV1 | null; phrase: string; niveau?: 'h1' | 'h2';
}) {
  const coureur = profilCoureur(profil);
  const reperes: [string, string | null, string, string, CleTest][] = [
    ['Seuil 1', profil.fc_seuil1 !== null ? String(profil.fc_seuil1) : null, 'bpm', 'Le test de la parole', 'parole'],
    ['Vitesse critique', profil.vc_ms !== null ? allure(profil.vc_ms) : null, 'min/km', 'Ton seuil 2 en allure', 'vitesse_critique'],
    ['Seuil 2', profil.fc_seuil2 !== null ? String(profil.fc_seuil2) : null, 'bpm', 'Mesurée en séance', 'fc_seuil2'],
  ];
  const aucun = reperes.every(([, valeur]) => !valeur);
  return (
    <section className={s.styleC} aria-label="Tes repères">
      <span className={s.eyebrow}>Ta carte d’identité de coureur</span>
      <Titre>{coureur ? coureur.nom : aucun ? 'À remplir avec tes tests' : 'Il reste ta vitesse critique'}</Titre>
      {coureur && (
        <>
          <div className={s.curseur} role="img" aria-label={`Entre rapide et endurant, tu es ${coureur.nom.toLowerCase()}`}>
            <i style={{ left: `${Math.max(0, Math.min(100, ((coureur.coefficient - 0.8) / 0.2) * 100))}%` }} />
          </div>
          <div className={s.curseurL} aria-hidden="true">
            <span className={clsx(coureur.coefficient < 0.9 && s.ici)}>plutôt rapide</span>
            <span className={clsx(coureur.coefficient >= 0.9 && s.ici)}>plutôt endurant</span>
          </div>
        </>
      )}
      <p>{coureur ? coureur.texte : v1 ? STYLE_SANS_TEST_V1[v1] : STYLE_SANS_TEST}</p>
      <div className={s.reperes}>
        {reperes.map(([titre, valeur, unite, test, cle]) => {
          const contenu = (
            <>
              <span>{titre}</span>
              <b>{valeur ?? 'à tester'}</b>
              <small>{valeur ? `${unite} · ${test.charAt(0).toLowerCase()}${test.slice(1)}` : `${test} ›`}</small>
            </>
          );
          const cadre = valeur ? s.repere : `${s.repere} ${s.am}`;
          return valeur || !saisie ? <div key={titre} className={cadre}>{contenu}</div>
            : <Link key={titre} href={`${saisie}#${cle}`} className={cadre}>{contenu}</Link>;
        })}
      </div>
      <p>{phrase}</p>
      {aucun && saisie && <Link href={saisie} className={clsx(s.btn, s.clair, s.press)}>Entrer mon premier test</Link>}
    </section>
  );
}

// Loin de l'objectif et près de lui : les deux titres, le texte au toucher. v1 : ce que le moteur en fait ; « sans », rien.
export function Conseils({ profil, v1 }: { profil: Pick<Profil, 'vc_ms' | 'd_prime_m'>; v1: PreparationV1 | null }) {
  const coureur = profilCoureur(profil);
  const conseils = !coureur || v1 === 'sans' ? null : v1 ? conseilsV1(coureur.coefficient < 0.9) : coureur;
  if (!conseils) return null;
  const lignes: [string, string, 'eclair' | 'fiche'][] = [
    [v1 ? 'Loin de ton objectif' : 'Loin de ton objectif · ton point faible', conseils.loin, 'eclair'],
    [v1 ? 'Près de ton objectif' : 'Près de ton objectif · ton point fort', conseils.pres, 'fiche'],
  ];
  return (
    <Carte className="!py-3">
      <Surtitre>Ce que ta préparation en fait</Surtitre>
      {lignes.map(([titre, texte, picto]) => (
        <details key={titre} className="group border-b border-sauge">
          <summary className="cursor-pointer list-none flex items-center gap-3 min-h-[52px] py-1.5 text-t-texte font-bold text-indigo">
            <span className={s.rondP}><Ic p={picto} taille="m" /></span>
            <span className="flex-1">{titre}</span>
            <span aria-hidden className="text-gris transition-transform group-open:rotate-90">›</span>
          </summary>
          <p className="pb-3 pt-1 text-t-detail leading-relaxed text-gris">{texte}</p>
        </details>
      ))}
      <p className="pt-2.5 text-t-note leading-relaxed text-gris">{conseils.note}</p>
    </Carte>
  );
}
