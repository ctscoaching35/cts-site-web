'use client';
/**
 * La trame de l'app : les briques de l'habillage, montrées avec les vrais composants et les vraies feuilles de style, sur des
 * exemples inventés. Toute page de l'app (fiche, calculateur, calendrier, profil, formulaire) se compose avec ces briques.
 */
import { useState } from 'react';
import clsx from 'clsx';
import s from './habillage.module.css';
import f from './fiche.module.css';
import { Bandeau, Corps, Page, Titre } from './Bandeau';
import { Ic, PastilleEtat, Photo } from './Pieces';
import SelecteurDate from './SelecteurDate';

const CORPS_FICHE = `
<h2>1. Un titre de section</h2>
<div class="deux-colonnes">
  <div><h3>Une idée</h3><p>Deux colonnes pour comparer ou séparer deux idées. Chaque colonne est une sous-carte sauge, avec son petit titre vert.</p></div>
  <div><h3>L’autre idée</h3><p>Le texte reste sur une largeur confortable à lire, avec un interligne généreux et des mots-clés en <strong>gras indigo</strong>.</p></div>
</div>
<h2>2. Un tableau</h2>
<div class="tableau"><table>
  <thead><tr><th>Exemple : sortie de 1 h 30</th><th></th></tr></thead>
  <tbody><tr><td>Poids avant</td><td>70,0 kg</td></tr><tr><td>Poids après</td><td>68,6 kg</td></tr><tr><td><strong>Pertes</strong></td><td><strong>environ 1,3 L par heure</strong></td></tr></tbody>
</table></div>
<div class="attention"><p><strong>Un point d’attention</strong> : l’encadré ambré signale ce qu’il ne faut pas rater, sans alarmer.</p></div>
`;

function Section({ numero, titre, texte, children }: { numero: string; titre: string; texte: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3.5">
      <div className={s.titreS}><h2>{numero} · {titre}</h2></div>
      <p className={s.note}>{texte}</p>
      {children}
    </section>
  );
}

export default function Trame() {
  const [date, setDate] = useState('2027-03-27');
  const [principale, setPrincipale] = useState(true);
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app', libelle: 'Accueil' }}>
        <Titre surtitre="La trame de l’app" titre="Un seul visuel, sur chaque page">
          <p>Le bandeau indigo avec ses courbes de niveau, la carte blanche qui monte dessus, le vert et la menthe : les mêmes briques partout.</p>
          <span className={clsx(s.mq, f.lecture)}>Exemples inventés</span>
        </Titre>
      </Bandeau>
      <Corps monte>
        <div className="flex flex-col gap-10">
          <Section numero="1" titre="Le bandeau et la carte qui monte"
            texte="Chaque page s’ouvre sur le bandeau indigo (retour à gauche, surtitre, titre, une phrase). La première carte de contenu remonte sur lui. C’est ce que tu vois en haut de cette page.">
            <div className={s.rang}>
              <span className={clsx(s.rond, s.v)}><Ic p="livre" taille="m" /></span>
              <span className={s.txt}><b>Le même bandeau pour les fiches, le calendrier, le profil, les formulaires</b><span>Seul le titre change.</span></span>
            </div>
          </Section>

          <Section numero="2" titre="La carte de lecture (fiches, calculateurs)"
            texte="Le message clé en carte de couleur, une grande carte blanche pour lire (titres à tiret menthe, encadré ambré pour les points d’attention), puis une bande indigo à courbes de niveau en fin de page.">
            <aside className={f.cle}><span className={f.cleEtiquette}>À retenir</span><p>Le message clé d’une page passe en tête, dans une carte de couleur, comme les cartes de l’accueil.</p></aside>
            <article className={clsx(f.fiche, s.press)} dangerouslySetInnerHTML={{ __html: CORPS_FICHE }} />
            <section className={clsx(f.bande, s.contours)}>
              <h2>Une bande indigo pour le coaching</h2>
              <ul><li><strong>Des courbes de niveau</strong> en fond, comme le bandeau.</li><li><strong>Des cartes translucides</strong>, comme « Envie qu’on te suive ».</li><li><strong>Un seul message fort</strong>, en fin de page.</li></ul>
            </section>
          </Section>

          <Section numero="3" titre="Les rangées et les états (calendrier, listes)"
            texte="Une rangée = un bloc de date ou une icône, un titre, une ligne de détail, et l’état en pastille de couleur.">
            <div className="flex flex-col gap-2.5">
              {([['15', 'mars', 'Trail du Mont-Dol', '28 km · 1 200 m D+', 'ouvertes'], ['24', 'mai', 'Les Crêtes de l’Arrée', '42 km · 2 100 m D+', 'tirage'], ['12', 'sept.', 'Ultra des Contreforts', '65 km · 3 800 m D+', 'dossard']] as const).map(([j, m, nom, mes, etat]) => (
                <div key={nom} className={s.rang}>
                  <span className={clsx(s.rond, s.n)}><span className="flex flex-col items-center leading-none"><b className="text-[22px] font-extrabold">{j}</b><small className="mt-[3px] text-[10px] font-bold uppercase tracking-wider">{m}</small></span></span>
                  <span className={s.txt}><b>{nom}</b><span>{mes}</span><span className={s.reps}><PastilleEtat etat={etat} /></span></span>
                </div>
              ))}
            </div>
          </Section>

          <Section numero="4" titre="Les cartes de repères (zones, chiffres)"
            texte="Les chiffres à retenir vont en petites cartes alignées : une couleur, un titre, deux valeurs.">
            <ul className={s.zones}>
              {[['Endurance fondamentale', '#8FD1C3', '3', 'sous 143', '6:39 à 5:48'], ['Seuil 1', '#17A089', '4-5', '143 à 153', '5:48 à 5:27'], ['Tempo', '#0C6E5F', '6', '153 à 164', '5:27 à 4:54']].map(([nom, couleur, rpe, fc, al]) => (
                <li key={nom} className={s.zone}>
                  <div className={s.n}><i style={{ background: couleur }} /><b>{nom}</b><span className={s.rpe}>RPE {rpe}</span></div>
                  <div className={s.v}><span>FC</span><b>{fc}</b></div>
                  <div className={s.v}><span>Allure /km</span><b>{al}</b></div>
                </li>
              ))}
            </ul>
          </Section>

          <Section numero="5" titre="Les formulaires"
            texte="Des champs hauts et arrondis, un menu déroulant au même niveau, un calendrier aux couleurs de l’app, un choix à deux options et un bouton vert pleine largeur.">
            <div className={s.carte}>
              <label className={s.champ}>Nom de la course<input placeholder="Trail des…" defaultValue="TKB" /></label>
              <label className={s.champ}>Date<SelecteurDate valeur={date} onValeur={setDate} /></label>
              <div className={s.deux}>
                <label className={s.champ}>Distance (km)<input type="number" defaultValue={28} /></label>
                <label className={s.champ}>Dénivelé (m D+)<input type="number" defaultValue={1000} /></label>
              </div>
              <label className={s.champ}>Ton inscription
                <select defaultValue="avenir"><option value="avenir">Inscriptions à venir</option><option value="ouvertes">Inscriptions ouvertes</option></select>
              </label>
              <div className={s.seg} role="group" aria-label="Sa place dans ta saison">
                <button type="button" aria-pressed={principale} onClick={() => setPrincipale(true)}>Principale</button>
                <button type="button" aria-pressed={!principale} onClick={() => setPrincipale(false)}>Secondaire</button>
              </div>
              <button type="button" className={clsx(s.btn, s.press)}>Ajouter à mon calendrier</button>
            </div>
          </Section>

          <Section numero="6" titre="Les photos"
            texte="Une photo ouvre ou accompagne une page : entière à l’ordinateur, à côté du texte ; cadrée sur le sujet (et vérifiée) sur téléphone.">
            <Photo fichier="vallee" alt="Deux personnes au bord d’une falaise boisée, au-dessus d’un canal" legende="Le trail, même loin de la montagne." />
          </Section>
        </div>
      </Corps>
    </Page>
  );
}
