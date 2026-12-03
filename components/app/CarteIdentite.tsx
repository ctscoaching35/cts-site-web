import { Bouton, Carte, Champ, TitreSection } from '@/components/app/habillage/Briques';
import FormulaireValeurs from '@/components/app/FormulaireValeurs';
import NotesCoach from '@/components/app/NotesCoach';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import TestVcCoach from '@/components/app/TestVcCoach';
import VoletModifier from '@/components/app/VoletModifier';
import { renommerAthlete } from '@/lib/app/actionsCoaching';
import { allureDepuisVitesse } from '@/lib/app/allureCoach';
import { derniereModif, etiquetteModif, type DossierLu } from '@/lib/app/dossier';
import AvantAppelCoach from '@/components/app/AvantAppelCoach';
import { QUESTIONS_COACHING } from '@/lib/app/coachingRegles';
import { A_REMPLIR, blocAvantAppel, blocPeuChange, blocQui, champsManquants, signauxAContacter, TITRES_TESTS, type CourseIdentite, type LigneIdentite, type TitresTests } from '@/lib/app/identiteAthlete';
import c from './carteIdentite.module.css';

// Les lignes d'un bloc : le libellé, la valeur (ou « à remplir »), et en petit sa date et son auteur (ou une note).
function Lignes({ lignes }: { lignes: LigneIdentite[] }) {
  return (
    <dl className={c.lignes}>
      {lignes.map((l) => (
        <div key={l.cle} id={`identite-${l.cle}`} className={c.ligne}>
          <dt className={c.libelle}>{l.libelle}</dt>
          <dd className={c.valeur}>
            {l.valeur ?? <span className={c.vide}>{A_REMPLIR}</span>}
            {(l.modif || l.note) && <small className={c.petit}>{[l.valeur ? l.modif : '', l.note].filter(Boolean).join(' · ')}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * LA CARTE D'IDENTITÉ DE L'ATHLÈTE (étape 3 du dossier unique, 02/12/2026), en haut de la page du coaché dans l'espace coach :
 * son dossier en quatre blocs, chaque valeur avec sa date et son auteur, et un bouton « Modifier » par bloc qui ouvre les champs
 * des gestes existants (aucune logique d'écriture ici). Rien n'est retiré de la page : la carte s'ajoute au-dessus.
 * essai : la page d'essai à données inventées (app/app/trame/identite) ; les champs restent éteints.
 */
export default function CarteIdentite({ athleteId, dossier, profil, course, indice, titres = TITRES_TESTS, aujourdhui, pointDuDimanche = true, essai = false }: {
  athleteId: string; dossier: DossierLu; profil: Record<string, string | string[]>; course: CourseIdentite | null; indice: string | null;
  titres?: TitresTests; aujourdhui: string; pointDuDimanche?: boolean; essai?: boolean;
}) {
  const f = dossier.fiche;
  const manque = champsManquants(dossier, profil, course);
  const contacter = signauxAContacter(dossier, aujourdhui);
  const notes = f.notes_coach?.trim() ?? '';
  return (
    <section aria-label="Carte d’identité de l’athlète" className={c.pile}>
      <TitreSection titre="Carte d’identité" />

      {/* Une seule zone ambre par page (trame §5, choix du coach du 03/12) : « À contacter » et « À compléter » ensemble. */}
      {(contacter.length > 0 || manque.length > 0) && (
        <Carte attention surtitre={manque.length > 0 ? 'À compléter' : undefined}>
          {contacter.length > 0 && <p className={c.valeur}>À contacter : {contacter.map((x) => x.texte).join(' · ')}</p>}
          {manque.length > 0 && (
            <ul className={c.manque}>
              {manque.map((m) => <li key={m.cle}><a href={`#${m.ancre}`} className={c.lien}>{m.libelle}</a></li>)}
            </ul>
          )}
        </Carte>
      )}
      {manque.length === 0 && (
        <Carte><p className={c.valeur}>Dossier complet</p></Carte>
      )}

      <Carte surtitre="Qui il est">
        <VoletModifier essai={essai} lecture={<Lignes lignes={blocQui(dossier, course)} />}>
          <form action={renommerAthlete.bind(null, athleteId)} className={c.notes}>
            <Champ libelle="Son prénom puis son nom">
              <input name="nom" defaultValue={f.nom} maxLength={80} required />
            </Champ>
            <p className={c.apercu}>Écris le prénom d’abord : la liste se classe par prénom. Rien ne change dans Nolio.</p>
            <Bouton type="submit" ton="vert" court>Enregistrer</Bouton>
          </form>
        </VoletModifier>
      </Carte>

      <Carte surtitre="Ce qui change peu">
        <VoletModifier essai={essai} lecture={<Lignes lignes={blocPeuChange(dossier, profil, indice, titres)} />}>
          <div className={c.pile}>
            <p className={c.sousTitre}>Ses repères</p>
            <FormulaireValeurs athleteId={athleteId} fc1={f.fc_seuil1} vs1Allure={f.v_seuil1_ms ? allureDepuisVitesse(f.v_seuil1_ms) : null}
              vcAllure={f.vc_ms ? allureDepuisVitesse(f.vc_ms) : null} fc2={f.fc_seuil2} titres={titres} />
            <p className={c.sousTitre}>Son test de vitesse critique</p>
            <TestVcCoach athleteId={athleteId} aujourdhui={aujourdhui} />
            <p className={c.sousTitre}>Son profil de coureur</p>
            <ProfilAthlete athleteId={athleteId} profil={profil} pointDuDimanche={pointDuDimanche} />
          </div>
        </VoletModifier>
      </Carte>

      {/* Ce qu'il a dit de son parcours pour préparer l'appel : pour toi seul, jamais envoyé au moteur. */}
      <Carte surtitre={QUESTIONS_COACHING.avantAppel.carte.titre}>
        <VoletModifier essai={essai} lecture={<Lignes lignes={blocAvantAppel(dossier, profil)} />}>
          <AvantAppelCoach athleteId={athleteId} profil={profil} />
        </VoletModifier>
      </Carte>

      <Carte surtitre="Ce que tu décides">
        <VoletModifier essai={essai} lecture={
          <dl className={c.lignes}>
            <div className={c.ligne}>
              <dt className={c.libelle}>Tes notes, pour toi seul</dt>
              <dd className={`${c.valeur} ${c.texteLibre}`}>
                {notes || <span className={c.vide}>{A_REMPLIR}</span>}
                {notes && etiquetteModif(derniereModif(dossier.dernieres, 'notes_coach')) && (
                  <small className={c.petit}>{etiquetteModif(derniereModif(dossier.dernieres, 'notes_coach'))}</small>)}
              </dd>
            </div>
          </dl>
        }>
          <NotesCoach athleteId={athleteId} texte={notes} />
        </VoletModifier>
      </Carte>
    </section>
  );
}
