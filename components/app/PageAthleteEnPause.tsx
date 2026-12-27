import type { ComponentProps } from 'react';
import clsx from 'clsx';
import { BlocNotes } from './CarteIdentite';
import CarteSavoir from './CarteSavoir';
import ObjectifsAVerifier from './ObjectifsAVerifier';
import PointsPourLui from './PointsPourLui';
import SonPointDuDimanche from './SonPointDuDimanche';
import { Carte } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';

// LE CORPS DE LA PAGE D'UN ATHLÈTE SOUS LA 9.x (maquette « La page d'un athlète, épurée », validée par le coach le 27/12/2026). Elle sert en automatique comme pendant la pause (le nom du fichier date de la pause,
// où la mise en page est née) : « À faire pour lui » en ambre, s'il y a un point ; ses courses à venir et ses plans ; à droite sur ordinateur, son profil en lignes repliées puis sa semaine passée. « Réglages » est
// posé dessous par la page. Rien n'est ouvert d'office ; un lien vers un champ ouvre sa ligne (components/app/OuvrirLeReglage.tsx).
type Props = {
  aVoir: ComponentProps<typeof PointsPourLui>;
  objectifs: ComponentProps<typeof ObjectifsAVerifier>;
  savoir: ComponentProps<typeof CarteSavoir> | null;
  resumes: { profil: string; reperes: string; notes: string; semaine: string };
  reperes: React.ReactNode;
  zones: React.ReactNode;
  notes: ComponentProps<typeof BlocNotes> | null;
  point: ComponentProps<typeof SonPointDuDimanche> | null;
  semainePassee: React.ReactNode;
};

// Une ligne repliée : son titre, ce qu'elle contient en une phrase, et son contenu au clic.
function Pli({ titre, resume, id, children }: { titre: string; resume: string; id?: string; children: React.ReactNode }) {
  return (
    <details id={id} className="group border-t first:border-t-0 border-indigo/[0.07] scroll-mt-6">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer min-h-[60px] py-2 flex items-center gap-3">
        <span className="flex-1 min-w-0">
          <span className="block text-t-texte font-bold text-indigo">{titre}</span>
          <span className="block text-t-note text-gris">{resume}</span>
        </span>
        <span aria-hidden className="text-lg text-gris transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="pb-3.5 space-y-3">{children}</div>
    </details>
  );
}

export default function PageAthleteEnPause({ aVoir, objectifs, savoir, resumes, reperes, zones, notes, point, semainePassee }: Props) {
  return (
    <div className={h.principal}>
      <PointsPourLui {...aVoir} />
      <div className={clsx(h.avecCote, h.coteDevant)}>
        <div className={h.principal}>
          <ObjectifsAVerifier {...objectifs} />
        </div>
        <div className={h.cote}>
          <section className={h.groupe}>
            <TitreSection titre="Son profil" droite={<span className="text-t-detail text-gris">Rempli une fois.</span>} />
            <Carte className="!py-0">
              {savoir && <Pli titre="Son profil" resume={resumes.profil}><CarteSavoir {...savoir} sansTitre /></Pli>}
              <Pli titre="Ses repères" resume={resumes.reperes}>{reperes}</Pli>
              {zones && (
                <Pli titre="Ses zones" resume="Ses zones et son style de coureur, tels que l’athlète les lit dans son app" id="ce-qu-il-lit">{zones}</Pli>
              )}
              {notes && <Pli titre="Ses notes" resume={resumes.notes}><BlocNotes {...notes} /></Pli>}
            </Carte>
          </section>
          {(point || semainePassee) && (
            <Carte className="!py-0">
              <Pli titre="Sa semaine passée" resume={resumes.semaine} id="sa-semaine-passee">
                {point && <SonPointDuDimanche {...point} />}
                {semainePassee}
              </Pli>
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}
