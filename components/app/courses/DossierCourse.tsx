import Link from 'next/link';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic, Silhouette } from '../habillage/Pieces';
import { Bandeau, Corps, Page } from '../habillage/Bandeau';
import Volets from './Volets';
import { joursAvant, silhouette } from '@/lib/app/saison';
import ProfilCourse from '../ProfilCourse';
import RepartitionPentes from '../RepartitionPentes';
import { Puces, Tableau } from '../Texte';
import { BlocSauge, TitreSection } from '../habillage/Briques';
import { EffortDuJourJ, TypeDeLaCourse } from './BlocsCourse';
import { LIEN } from '../Ui';
import { nomDeLaCourse, pentesPourBarres, type Dossier, sansMontagne } from '@/lib/app/courseLibre';
import { determinantsCourts } from '@/lib/app/determinantsCourts';
import { dateLongue } from '@/lib/app/plan';
import ConsignesStrategie from '../ConsignesStrategie';
import { lignesDeZones, nomDeZone, texteAllure, texteFc } from '@/lib/app/dossierTexte';

// Le dossier d'une course sans plan (lot B, maquette « Course » validée le 16/11/2026) : ce que la course demande au corps, l'effort
// du jour J, les zones, la nutrition (la séance type par zone ira avec les tests, sur la page des zones). Les phrases viennent du moteur (POST /v1/course-libre, textes AF
// du moteur 8.470), affichées telles qu'il les rend ; le site ne met que les titres de sections et les liens. Aucun texte ne
// parle de « ta préparation » ni de « ton plan ».
// Ce composant ne lit rien (ni session ni base) : le visiteur (dans son navigateur), le compte gratuit et l'acheteur (sur le
// serveur) l'affichent de la même façon. Les gestes (partager, supprimer, effacer la stratégie) arrivent en `partager`, `pied`
// et `effacerStrategie`, déjà bâtis par la page.
export type FicheDeCourse = { slug: string; titre: string; texte: string };

// Le corps des pages (docs/TRAME_VISUELLE.md, §5) : dans chaque volet, des sections à tiret menthe ; une carte par section, ses
// groupes de lignes en blocs sauge. Sur ordinateur, les deux sections d'un volet se rangent côte à côte.

export default function DossierCourse({ dossier, fiches, fiche, nutritionHref, profilHref, partager, effacerStrategie = null, avant = null, pied = null, retour = { href: '/app/courses', libelle: 'Tes courses' } }: {
  dossier: Dossier; fiches: FicheDeCourse[]; fiche: (slug: string) => string; nutritionHref: string | null;
  // Où faire un test (le profil de l'app gratuite) ; null pour qui n'a plus l'app gratuite (un acheteur).
  profilHref: string | null;
  partager: ReactNode; effacerStrategie?: ReactNode; avant?: ReactNode; pied?: ReactNode; retour?: { href: string; libelle: string };
}) {
  const { reponse: r, strategie } = dossier;
  const c = r.course;
  const e = r.effort_jour_j;
  const zones = lignesDeZones(r);
  const barres = pentesPourBarres(r);
  const t = r.profil.troncons;
  const nom = (z: string) => zones.find((l) => l.zone === z)?.libelle ?? nomDeZone(z);
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const jm = joursAvant(c.date, aujourdhui);
  const dessin = c.trace_ignoree ? null : silhouette(r.profil.points);

  const parcours = (
    <>
      {/* Le type de la course : sa phrase est celle du moteur (AF.2), l'échelle les trois seuils. */}
      <div className={s.groupe}>
        <TitreSection titre="Le type de ta course" droite={<span className={s.mq}>{Math.round(c.densite_mkm)} m D+/km</span>} />
        <section className={s.carte}>
          <div className={s.blocCorps}><TypeDeLaCourse classe={c.classe} libelle={c.classe_libelle} /></div>
        </section>
      </div>

      {/* Le profil : fin, comme dans l'app des acheteurs ; sans trace, la phrase du moteur. Ses tronçons dans la même carte. */}
      <div className={s.groupe}>
        <TitreSection titre="Profil de la course" />
        <section className={s.carte}>
          <div className={s.blocCorps}>
            {c.trace_ignoree && (
              <p className="font-semibold text-indigo">Ta trace GPX n’a pas pu être lue : le dossier part de la distance et du dénivelé que tu as donnés.</p>
            )}
            {r.profil.points && !c.trace_ignoree ? (
              <>
                <ProfilCourse points={r.profil.points} />
                {barres && <RepartitionPentes pentes={barres} />}
              </>
            ) : (
              r.profil.sans_trace && <p>{sansMontagne(r.profil.sans_trace)}</p>
            )}
          </div>
          {t && (t.homogene || t.tableau) && (
            <>
              <h3 className={s.cT}>{t.titre}</h3>
              <div className={s.blocCorps}>{t.homogene ? <p>{t.homogene}</p> : t.tableau && <Tableau lignes={t.tableau} />}</div>
            </>
          )}
        </section>
      </div>
    </>
  );
  const effortDuJour = (
    <>
      <div className={s.groupe}>
        <TitreSection titre={r.determinants.titre} />
        <section className={s.carte}>
          <ul className="px-1">
            {determinantsCourts(r).map((d, i) => (
              <li key={d.cle} className={clsx('py-3', i > 0 && 'border-t border-bord')}>
                <div className="font-bold text-indigo">{d.nom}</div>
                <div className="mt-0.5 text-t-note text-gris leading-snug">{d.phrase}</div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* L'effort du jour J : la grille du moteur, et, avec des repères, leurs FC et allures ; puis tes zones, avec les repères du profil. */}
      <div className={s.groupe}>
        <TitreSection titre="Ton effort le jour J" />
        <section className={s.carte}>
          <BlocSauge titre="Selon le terrain"><EffortDuJourJ effort={e} nom={nom} profilHref={profilHref} /></BlocSauge>
          {zones.length > 0 ? (
            <BlocSauge titre="Tes zones">
              <div>
                <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-2 pb-2 text-t-micro font-bold tracking-[0.08em] uppercase text-gris">
                  <span>Zone</span><span>FC</span><span>Allure</span>
                </div>
                <ul>
                  {zones.map((z) => (
                    <li key={z.zone} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-x-2 items-center min-h-[46px] border-t border-bord text-t-note text-indigo">
                      <span className="font-bold leading-tight">{z.libelle}</span>
                      <span className={texteFc(z.fc) ? '' : 'text-gris'}>{texteFc(z.fc)?.replace(/^FC /, '') ?? '—'}</span>
                      <span className={texteAllure(z.allure) ? '' : 'text-gris'}>{texteAllure(z.allure)?.replace(' /km', '') ?? '—'}</span>
                    </li>
                  ))}
                </ul>
                {profilHref && (r.zones?.manque?.length ?? 0) > 0 && <Link href={profilHref} className={LIEN}>Compléter mes tests ›</Link>}
              </div>
            </BlocSauge>
          ) : profilHref && (
            <BlocSauge titre="Tes zones">
              <p>Avec un test, tes zones s’affichent ici, avec tes FC et tes allures.</p>
              <Link href={profilHref} className={LIEN}>Faire un test ›</Link>
            </BlocSauge>
          )}
        </section>
      </div>
    </>
  );
  const nutrition = (
    <>
      {/* La nutrition du jour J : le calculateur (niveau de l'expérience rendu par le moteur). */}
      <div className={s.groupe}>
        <TitreSection titre="Ta nutrition en course" />
        <section className={s.carte}>
          <p className={s.cP}>avec le calculateur CTS</p>
          {strategie ? (
            <>
              <dl className={s.doses}>
                {strategie.cartes.map((k) => (
                  <div key={k.nom} className={s.dose}>
                    <dt>{k.nom}</dt>
                    <dd>{k.valeur}</dd>
                    {k.sous ? <small>{k.sous}</small> : null}
                  </div>
                ))}
              </dl>
              {strategie.le && <p className={s.aide}>Gardée le {dateLongue(strategie.le).replace(/^\S+ /, '')}</p>}
              <ConsignesStrategie consignes={strategie.consignes} />
            </>
          ) : (
            <p className={s.cP}>
              Ta stratégie de course se construit avec le calculateur : il part de ta durée et de ton niveau, et tient compte de ton
              intestin, de la chaleur et de ta sueur. Glucides, boisson, sodium et caféine, heure par heure.
              {nutritionHref && ' Garde-la : elle s’inscrit ici, sans avoir à la refaire.'}
            </p>
          )}
          {nutritionHref && (
            <Link href={nutritionHref} className={clsx(s.btn, s.press)}>
              {strategie ? 'Modifier ma stratégie' : 'Construis ta stratégie de course'}
            </Link>
          )}
          {strategie && effacerStrategie}
        </section>
      </div>

      {fiches.length > 0 && (
        <div className={s.groupe}>
          <TitreSection titre="À lire avant ta course" />
          <div className={clsx(s.liste, s.seule)}>
            {fiches.map((f) => (
              <Link key={f.slug} href={fiche(f.slug)}>
                <span><b>{f.titre}</b><span>{f.texte}</span></span><Ic p="chevron" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
  return (
    <Page>
      <Bandeau retour={retour}>
        <div className={s.ficheTitre}>
          <div>
            <span className={s.eyebrow}>Ta fiche de course</span>
            <h1>{nomDeLaCourse(r)}</h1>
            <p>{dateLongue(c.date, true)}</p>
          </div>
          {jm >= 0 && <span className={s.compteJ}><b>{jm || 'J'}</b><span>{jm ? `jour${jm > 1 ? 's' : ''}` : 'jour J'}</span></span>}
        </div>
        <dl className={s.faitsN}>
          <div><dt>Distance</dt><dd>{String(c.distance_km).replace('.', ',')} km</dd></div>
          <div><dt>Dénivelé +</dt><dd>{Math.round(c.dplus_m)} m</dd></div>
          <div><dt>Temps visé</dt><dd>{c.temps_cible}</dd></div>
        </dl>
        {dessin && <div className={s.sil}><Silhouette hauteurs={dessin} w={390} h={60} /></div>}
      </Bandeau>
      <Corps className={s.ficheCourse}>
        {avant}
        <Volets volets={[
          { cle: 'parcours', titre: 'Parcours', picto: 'fiche', ancre: 'parcours', contenu: parcours },
          { cle: 'effort', titre: 'Effort', picto: 'pouls', ancre: 'jour-j', contenu: effortDuJour },
          { cle: 'nutrition', titre: 'Nutrition', picto: 'nutrition', ancre: 'nutrition', contenu: nutrition },
        ]} />
        {partager}
        {pied}
      </Corps>
    </Page>
  );
}
