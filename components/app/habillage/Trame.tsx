'use client';
/**
 * La trame de l'app, montrée avec les vraies briques (Briques.tsx, Bandeau.tsx, Pieces.tsx, SelecteurDate.tsx) et les vraies
 * feuilles de style, sur des exemples inventés. Le mode d'emploi est dans docs/TRAME_VISUELLE.md. Page de travail :
 * développement seulement (app/app/trame/page.tsx).
 */
import { useState } from 'react';
import clsx from 'clsx';
import s from './habillage.module.css';
import f from './fiche.module.css';
import { Bandeau, Corps, Page, Titre } from './Bandeau';
import { Ic, PastilleEtat, Photo, RepereFiche } from './Pieces';
import { BandeIndigo, BlocDate, BlocSauge, Bouton, Carte, CarteCouleur, CarteLecture, CartesCouleur, Champ, MessageCle, PhotoTexte, Rangee, Reperes, Texte, TitreSection, Verres } from './Briques';
import SelecteurDate from './SelecteurDate';

const LECTURE = `
<h2>1. Ce que la descente fait à tes cuisses</h2>
<p>Un texte long se lit dans une grande carte blanche : une largeur confortable, un interligne généreux, les mots importants en <strong>gras indigo</strong>, les liens <a href="/app/trame">soulignés de menthe</a>.</p>
<div class="deux-colonnes">
  <div><h3>Ce qu’elle fait</h3><p>Deux blocs sauge pour comparer deux idées. Chacun a son petit titre vert.</p></div>
  <div><h3>Ce qu’elle ne fait pas</h3><p>Sur téléphone, ils passent l’un sous l’autre, sans rien perdre.</p></div>
</div>
<h2>2. Un exemple chiffré</h2>
<div class="tableau"><table>
  <thead><tr><th>Sortie de 1 h 30 au chaud</th><th>Mesure</th></tr></thead>
  <tbody><tr><td>Poids avant</td><td>70,0 kg</td></tr><tr><td>Poids après</td><td>68,6 kg</td></tr><tr><td><strong>Pertes</strong></td><td><strong>1,3 L par heure</strong></td></tr></tbody>
</table></div>
<div class="attention"><p><strong>Un point d’attention</strong> : l’encadré ambré signale ce qu’il ne faut pas rater. Un seul par section, sinon plus rien ne ressort.</p></div>
`;

const COURSES = [['15', 'mars', 'Trail du Mont-Dol', '28 km · 1 200 m D+', 'ouvertes'], ['24', 'mai', 'Les Crêtes de l’Arrée', '42 km · 2 100 m D+', 'attente'], ['12', 'sept.', 'Ultra des Contreforts', '65 km · 3 800 m D+', 'dossard']] as const;
const JOURS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
const ZONES = [['Endurance fondamentale', '#8FD1C3', '3', 'sous 143', '6:39 à 5:48'], ['Seuil 1', '#17A089', '4-5', '143 à 153', '5:48 à 5:27'], ['Tempo', '#0C6E5F', '6', '153 à 164', '5:27 à 4:54'], ['Seuil 2', '#2F2D4E', '7', '164 à 172', '4:54 à 4:36']];

function Section({ id, titre, texte, children }: { id: string; titre: string; texte: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-3.5 scroll-mt-24">
      <TitreSection titre={titre} />
      <Texte>{texte}</Texte>
      {children}
    </section>
  );
}

export default function Trame() {
  const [date, setDate] = useState('2027-03-27');
  const [principale, setPrincipale] = useState(true);
  const [terrain, setTerrain] = useState('Sentier');
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app', libelle: 'Accueil' }}>
        <Titre surtitre="La trame de l’app" titre="Un seul visuel, sur chaque page">
          <p>Chaque page s’ouvre sur ce bandeau indigo, avec ses courbes de niveau. La première carte monte dessus. Ensuite, toujours les mêmes briques.</p>
          <span className={clsx(s.mq, f.lecture)}>Exemples inventés</span>
        </Titre>
      </Bandeau>
      <Corps monte>
        <CartesCouleur>
          <CarteCouleur ton="n" picto="objectif" href="/app/trame" titre="L’indigo, le cadre" texte="Le bandeau, la bande de fin, les dates. Il tient la page." ou="Les dates, les bandes" />
          <CarteCouleur ton="v" picto="coche" href="/app/trame" titre="Le vert, l’action" texte="Le bouton principal et le message clé. Un seul par écran." ou="Les boutons" />
          <CarteCouleur ton="m" picto="eclair" href="/app/trame" titre="La menthe, l’accent" texte="Les chiffres, les tirets de titre, ce que l’œil doit trouver." ou="Les chiffres" />
          <CarteCouleur ton="b" picto="livre" href="/app/trame" titre="Le blanc, la lecture" texte="Les cartes où on lit et où on saisit, sur le fond crème." ou="Les cartes" />
        </CartesCouleur>

        <Section id="cle" titre="Le message clé" texte="L’idée à retenir passe en tête, dans une carte verte. Une seule par page.">
          <MessageCle>La descente use tes cuisses sans que ton souffle le voie, mais elles s’adaptent vite. Descends régulièrement, en commençant petit.</MessageCle>
        </Section>

        <Section id="lecture" titre="La carte de lecture" texte="Pour les fiches et les explications. Sa photo reste entière sur ordinateur, à côté du texte ; sur téléphone elle passe au-dessus, cadrée sur le sujet.">
          <div className={f.avecPhoto}>
            <figure className={clsx(f.photo, f.portrait)} style={{ '--pos': '50% 62%' } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/app/photos/descente-escaliers.jpg" alt="Un coureur descend un escalier en pierre dans un jardin" loading="lazy" />
            </figure>
            <CarteLecture html={LECTURE} />
          </div>
        </Section>

        <Section id="rangees" titre="Les rangées et les états" texte="Une ligne par chose : une date ou une icône, un titre, un détail, et l’état en pastille.">
          <div className="grid gap-3.5 lg:grid-cols-2">
            {COURSES.map(([j, m, nom, mes, etat]) => (
              <Rangee key={nom} tete={<BlocDate jour={j} mois={m} />} titre={nom} detail={mes} bas={<span className={s.reps}><PastilleEtat etat={etat} /><RepereFiche prete={etat === 'dossard'} /></span>} />
            ))}
            <Rangee href="/app/trame" picto="fiche" ton="v" surtitre="À faire" titre="Importer la trace de ta course" detail="Sa fiche se remplit à partir du fichier GPX." />
          </div>
        </Section>

        <Section id="reperes" titre="Les cartes de repères" texte="Les chiffres à retenir vont par trois, en petites cartes. Les zones ont chacune leur couleur.">
          <Reperes items={[{ nom: 'Distance', valeur: '28', unite: 'km' }, { nom: 'Dénivelé', valeur: '1 200', unite: 'm D+' }, { nom: 'Temps visé', valeur: '3 h 40' }]} />
          <ul className={s.zones}>
            {ZONES.map(([nom, couleur, rpe, fc, al]) => (
              <li key={nom} className={s.zone}>
                <div className={s.n}><i style={{ background: couleur }} /><b>{nom}</b><span className={s.rpe}>RPE {rpe}</span></div>
                <div className={s.v}><span>FC</span><b>{fc}</b></div>
                <div className={s.v}><span>Allure /km</span><b>{al}</b></div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="formulaire" titre="Le formulaire" texte="Des champs hauts et arrondis, le calendrier de l’app, des choix en pastilles, un seul bouton vert.">
          <div className="grid items-start gap-3.5 lg:grid-cols-2">
            <Carte surtitre="Nouvelle course" titre="Ajoute une course à ta saison">
              <Champ libelle="Nom de la course"><input placeholder="Trail des…" defaultValue="Trail du Mont-Dol" /></Champ>
              <Champ libelle="Date"><SelecteurDate valeur={date} onValeur={setDate} /></Champ>
              <div className={s.deux}>
                <Champ libelle="Distance (km)"><input type="number" defaultValue={28} /></Champ>
                <Champ libelle="Dénivelé (m D+)"><input type="number" defaultValue={1200} /></Champ>
              </div>
              <div className={s.seg} role="group" aria-label="Sa place dans ta saison">
                <button type="button" aria-pressed={principale} onClick={() => setPrincipale(true)}>Principale</button>
                <button type="button" aria-pressed={!principale} onClick={() => setPrincipale(false)}>Secondaire</button>
              </div>
              <div className={s.chips} role="radiogroup" aria-label="Terrain">
                {['Sentier', 'Montagne', 'Côte'].map((t) => (
                  <button key={t} type="button" role="radio" aria-checked={terrain === t} className={clsx(s.chip, s.press)} onClick={() => setTerrain(t)}>{t}</button>
                ))}
              </div>
              <Bouton>Ajouter à mon calendrier</Bouton>
              <Bouton ton="contour">Plus tard</Bouton>
            </Carte>
            <div className="flex flex-col gap-3.5">
              <Carte attention surtitre="À vérifier" titre="L’encadré d’attention">
                <p className={s.cP}>Ambré, jamais rouge. Pour la santé, une donnée qui manque, une date à confirmer. Il informe, il n’alarme pas.</p>
              </Carte>
              <Carte surtitre="Boutons et pastilles" titre="Trois boutons, pas plus">
                <p className={s.cP}>Le vert pour l’action principale. Le contour pour la seconde. Le clair sur l’indigo.</p>
                <div className={s.reps}>
                  <PastilleEtat etat="ouvertes" /><PastilleEtat etat="dossard" /><RepereFiche prete /><RepereFiche prete={false} />
                  <span className={s.mq}>4 minutes de lecture</span><span className={s.jm}>J-42</span>
                </div>
              </Carte>
            </div>
          </div>
        </Section>

        <Section id="corps" titre="Le corps des pages" texte="Sous le bandeau, des sections à tiret menthe comme celle-ci. Dans une carte, chaque groupe est un bloc sauge avec son petit titre vert ; les champs et les pastilles restent blancs.">
          <div className={s.avecCote}>
            <div className={s.principal}>
              <Carte>
                <BlocSauge titre="Ta sortie longue">
                  <div className={s.chips} role="radiogroup" aria-label="Le jour de ta sortie longue">
                    {JOURS.map((j) => (
                      <label key={j} className={s.chip}><input type="radio" name="trame-jour" defaultChecked={j === 'Dim.'} />{j}</label>
                    ))}
                  </div>
                  <p className={s.aide}>Une question courte se répond par des pastilles. Chacune porte son bouton radio ou sa case : le choix passe en indigo.</p>
                </BlocSauge>
                <BlocSauge titre="Ton temps visé" aFaire>
                  <label className={s.champ}><span className="sr-only">Temps visé</span><input placeholder="2h15" /></label>
                  <p className={s.aide}>Le point ambre marque ce qu’il reste à remplir. Une seule zone ambre par page.</p>
                </BlocSauge>
                <BlocSauge titre="Sa trace GPX" droite={<span className={s.mq}>facultative</span>}>
                  <p>Un bloc peut porter une étiquette après son titre. Jamais une carte dans une carte : dedans, c’est un bloc sauge.</p>
                </BlocSauge>
                {/* Famille 2 (03/12/2026) : le formulaire long. */}
                <BlocSauge titre="Une réponse longue">
                  <div className={s.champ}>
                    <label htmlFor="trame-longue">Tes courses les plus marquantes</label>
                    <textarea id="trame-longue" rows={2} className={s.saisieLongue} defaultValue="Trail de 42 km, 1 800 m D+, 5 h 40" />
                  </div>
                  <div className="flex flex-col gap-2" role="radiogroup" aria-label="Une réponse d’une phrase">
                    <label className={clsx(s.choixLong, s.pris)}><input type="radio" name="trame-phrase" className="sr-only" defaultChecked />Une réponse d’une phrase : une ligne entière, le choix en indigo.</label>
                    <label className={s.choixLong}><input type="radio" name="trame-phrase" className="sr-only" />Au-delà de trois mots, plus de pastille.</label>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <span className={clsx(s.caseMoment, s.pris)}><Ic p="coche" /></span><span className={s.caseMoment}><Ic p="coche" /></span><span className={s.caseMoment}><Ic p="coche" /></span>
                  </div>
                  <p className={s.aide}>La case d’une grille (des moments, des jours) : cochée, elle passe en indigo.</p>
                </BlocSauge>
              </Carte>
            </div>
            <div className={s.cote}>
              <Carte surtitre="Sur ordinateur" titre="Une colonne qui reste à l’écran">
                <p className={s.cP}>Le contenu à gauche, large. À droite, une colonne étroite qui suit le défilement : un sommaire, un réglage, un résultat. Sur téléphone, elle passe dessous.</p>
              </Carte>
            </div>
          </div>
          <Photo detail fichier="chaussures" alt="Deux paires de chaussures de trail sur des pavés" />
          <Texte>La photo de détail : une par page au plus, entre deux sections. Entière sur téléphone, en bande sur ordinateur. Un détail, jamais un visage coupé.</Texte>
        </Section>

        {/* Familles 3 et 4 (03/12/2026) : l'espace du coach, les pages de l'acheteur d'un plan. */}
        <Section id="devant" titre="Ce qui est à faire passe devant" texte="Ce qui est à faire s’écrit en premier : en tête sur téléphone, au-dessus du contenu sur ordinateur. La colonne étroite s’écrit ensuite : elle suit sur téléphone, et tient la droite de l’écran sur ordinateur.">
          <div className={clsx(s.avecCote, s.coteDevant, s.suit)}>
            <div className={s.avant}>
              <Carte surtitre="À faire" titre="Une question, deux réponses">
                <p className={s.cP}>Le seul bouton vert de l’écran est ici. Répondu ou masqué, ce bloc ne prend plus aucune place.</p>
                <div className={s.actions}><Bouton>Oui</Bouton><Bouton ton="contour">Non, je corrige</Bouton></div>
              </Carte>
            </div>
            <aside className={s.cote}>
              <section className={clsx(s.carte, s.nuit)}>
                <span className={s.cT}>La colonne écrite devant</span>
                <h3 className={s.cH}>L’objectif, la montagne, les chiffres</h3>
                <p className={s.cP}>Sur l’indigo, le bouton est clair : le vert reste à ce qui est à faire.</p>
                <Bouton ton="clair" href="/app/trame">Voir ma préparation</Bouton>
              </section>
            </aside>
            <div className={s.principal}>
              <TitreSection titre="Ta semaine" droite={<span className={s.mq}>Semaine de charge</span>} />
              <Carte>
                <p className={s.cP}>Le titre de la section porte une étiquette au bout ; la carte ne redit pas son titre.</p>
                <BlocSauge><p>Dans la carte, la note ou le détail d’une ligne ouverte est un bloc sauge.</p></BlocSauge>
              </Carte>
              <a href="/app/trame" className={clsx(s.rang, s.fine, s.press)}><span>Une rangée fine : un lien d’une ligne <span className={s.compte}>3</span></span><Ic p="chevron" /></a>
            </div>
          </div>
        </Section>

        <Section id="coach" titre="L’espace du coach" texte="Son menu vit dans le bandeau, avec le titre de la page et son action côte à côte. Plus de menu à gauche : le contenu prend toute la largeur.">
          <section className={clsx(s.carte, s.nuit)}>
            <nav className={s.menuCoach} aria-label="Exemple du menu du coach">
              <a href="/app/trame" aria-current="page">Mes athlètes <span className={s.compte}>12</span></a><a href="/app/trame">Chiffres</a><a href="/app/trame">Demandes</a>
            </nav>
            <div className={s.teteCoach}>
              <div><span className={s.cT}>Espace coach</span><h3 className={s.cH}>Le titre de la page</h3></div>
              <div className={s.teteAction}><Bouton ton="clair" court>+ Ajouter un athlète</Bouton></div>
            </div>
          </section>
        </Section>

        <PhotoTexte titre="Une photo, et son texte" photo={<Photo fichier="vallee" alt="Deux personnes au bord d’une falaise boisée, au-dessus d’un canal" />}>
          <Texte>Les photos sont les vôtres, jamais des images de banque. Le sujet reste entier : la tête dégagée, les pieds dans le cadre.</Texte>
          <Texte>Sur ordinateur, la photo se range à côté du texte. Sur téléphone, elle passe au-dessus.</Texte>
        </PhotoTexte>

        <BandeIndigo surtitre="La bande indigo" titre="Un seul message fort, en fin de page">
          <p>Elle reprend le bandeau : même indigo, mêmes courbes de niveau. Ses cartes sont translucides.</p>
          <Verres points={[
            <><strong>Une par page</strong>, toujours en bas. Deux bandes, et plus aucune ne compte.</>,
            <><strong>Trois cartes au plus</strong>, une idée courte dans chacune.</>,
            <><strong>Un bouton clair</strong> si la bande mène quelque part.</>,
          ]} />
          <Bouton ton="clair" href="/app" picto="fleche" court>Revenir à l’accueil</Bouton>
        </BandeIndigo>
      </Corps>
    </Page>
  );
}
