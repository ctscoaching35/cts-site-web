import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CompterOffre from '@/components/CompterOffre';
import EnTetePlan from '@/components/plan/EnTetePlan';
import { plansOffre as t } from '@/lib/content';
import { API_URL } from '@/lib/plan';
import { enTetesMoteur } from '@/lib/app/cleMoteur';
import { planOuvert } from '@/lib/planAcces';

// La page des plans clé en main (CTS_LANCEMENT_CADRAGE.md dans le dépôt du moteur, L2, décision coach du
// 13/10/2026). Fermée comme le questionnaire jusqu'au lancement (lib/planAcces.ts) ; les prix viennent de l'API.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Préparation CTS : ta préparation trail sur mesure — CTS Coaching',
  description:
    'Une préparation trail construite sur ta course, ton niveau, ton terrain et tes disponibilités, écrite en entier d’après tes réponses et envoyée dans Nolio, par la méthode de deux kinésithérapeutes du sport. Achat unique.',
};

async function prixParMois(): Promise<Record<string, number> | null> {
  try {
    const r = await fetch(`${API_URL}/v1/config`, { next: { revalidate: 3600 }, headers: enTetesMoteur() });
    return r.ok ? (await r.json()).prix_eur_par_mois ?? null : null;
  } catch {
    return null;
  }
}

// La page suit la DA du site (accueil : components/Hero, Problem, Offer, BlocApp) : angles droits, boutons `.btn`,
// surtitres très espacés, grands titres, numéros en filigrane, sections sable, blanches et indigo en alternance.
const LARGE = 'mx-auto max-w-6xl px-6 lg:px-10';
const SECTION = 'py-20 lg:py-28';

function Coche() {
  return (
    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-teal/15 border border-teal flex items-center justify-center mt-0.5">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="M2 6L5 9L10 3" stroke="#138F7C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function EnTeteSection({ eyebrow, title, clair = false, centre = false }: { eyebrow: string; title: string; clair?: boolean; centre?: boolean }) {
  return (
    <div className={centre ? 'text-center max-w-3xl mx-auto mb-12 lg:mb-16' : 'mb-12 lg:mb-16'}>
      <span className={`eyebrow block mb-4 ${clair ? 'text-teal-light' : 'text-teal'}`}>{eyebrow}</span>
      <h2 className={`text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05] ${clair ? 'text-white' : 'text-indigo'}`}>{title}</h2>
    </div>
  );
}

export default async function PagePlans() {
  if (!(await planOuvert())) notFound();
  const prix = await prixParMois();
  const des = prix ? Math.min(...Object.values(prix)) : null;
  return (
    <div className="min-h-screen bg-sand">
      <CompterOffre />
      <EnTetePlan site />
      <main>
        <section className="relative bg-indigo text-white overflow-hidden">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full bg-teal/10 blur-3xl -translate-y-1/3 translate-x-1/3" aria-hidden="true" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-teal/5 blur-3xl translate-y-1/3 -translate-x-1/3" aria-hidden="true" />
          <div className={`relative ${LARGE} py-20 lg:py-32`}>
            <span className="eyebrow text-teal-light block mb-5">{t.hero.eyebrow}</span>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold leading-[1.02] lg:leading-[0.98] mb-6 max-w-4xl">{t.hero.title}</h1>
            <p className="text-white/85 text-lg lg:text-xl font-light leading-relaxed max-w-2xl mb-10">{t.hero.subtitle}</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
              <a href="/plan" className="btn btn-primary">{t.hero.cta}</a>
              <span className="text-white/70 text-sm">
                {des !== null && <strong className="text-white text-base">Dès {des} €. </strong>}
                {t.hero.note}
              </span>
            </div>
          </div>
        </section>

        <section className={`${LARGE} ${SECTION}`}>
          <EnTeteSection eyebrow={t.etapes.eyebrow} title={t.etapes.title} />
          <ol className="grid gap-x-6 lg:gap-x-12 gap-y-12 md:grid-cols-3">
            {t.etapes.items.map((e, i) => (
              <li key={e.titre}>
                <div className="text-teal/20 font-black text-7xl leading-none mb-4 tracking-tighter" aria-hidden="true">0{i + 1}</div>
                <div className="border-t-2 border-indigo pt-6">
                  <h3 className="text-xl font-extrabold text-indigo mb-4 leading-snug">{e.titre}</h3>
                  <p className="text-indigo/70 leading-relaxed text-[15px]">{e.texte}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-white">
          <div className={`${LARGE} ${SECTION} grid lg:grid-cols-12 gap-x-12`}>
            <div className="lg:col-span-5">
              <EnTeteSection eyebrow={t.contenu.eyebrow} title={t.contenu.title} />
            </div>
            <ul className="lg:col-span-7 space-y-5 lg:pt-2">
              {t.contenu.items.map((x) => (
                <li key={x} className="flex items-start gap-4 text-indigo/85 leading-relaxed">
                  <Coche />
                  <span>{x}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Plus de plan d'exemple en PDF (décision coach du 02/11/2026 : on arrête le PDF du plan). */}
        <section className={`${LARGE} ${SECTION} grid lg:grid-cols-12 gap-x-12`}>
          <div className="lg:col-span-5">
            <EnTeteSection eyebrow={t.coachs.eyebrow} title={t.coachs.title} />
          </div>
          <p className="lg:col-span-7 border-l-2 border-teal pl-5 text-indigo/75 text-lg leading-relaxed self-start lg:mt-2">{t.coachs.texte}</p>
        </section>

        <section className="relative bg-indigo text-white overflow-hidden">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full bg-teal/10 blur-3xl -translate-y-1/3 translate-x-1/3" aria-hidden="true" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-teal/5 blur-3xl translate-y-1/3 -translate-x-1/3" aria-hidden="true" />
          <div className={`relative ${LARGE} ${SECTION}`}>
            <EnTeteSection eyebrow={t.prix.eyebrow} title={t.prix.title} clair centre />
            {prix && (
              <div className="grid gap-4 sm:grid-cols-3 max-w-4xl mx-auto mb-10">
                {t.prix.durees.map((d) => (
                  <div key={d.mois} className="bg-gradient-to-br from-indigo-soft/40 to-indigo-dark border border-white/10 px-6 py-10 text-center">
                    <div className="eyebrow text-white/70 mb-5">{d.mois} mois · {d.semaines} semaines</div>
                    <div className="text-6xl font-black text-teal-light whitespace-nowrap">{prix[String(d.mois)]} €</div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-white/70 text-lg leading-relaxed text-center max-w-2xl mx-auto mb-10">{t.prix.note}</p>
            <div className="text-center"><a href="/plan" className="btn btn-primary">{t.hero.cta}</a></div>
          </div>
        </section>

        <section className={`${LARGE} ${SECTION} grid lg:grid-cols-12 gap-x-12`}>
          <div className="lg:col-span-5">
            <EnTeteSection eyebrow={t.limites.eyebrow} title={t.limites.title} />
          </div>
          <div className="lg:col-span-7 lg:pt-2">
            <ul className="space-y-5 mb-8 text-indigo/80 leading-relaxed">
              {t.limites.items.map((x) => <li key={x} className="border-l-2 border-teal pl-5">{x}</li>)}
            </ul>
            <a href={t.limites.lienCoaching.href} className="font-bold text-teal underline underline-offset-4">
              {t.limites.lienCoaching.label} →
            </a>
          </div>
        </section>

        <section className="bg-white">
          <div className={`${LARGE} ${SECTION} grid lg:grid-cols-12 gap-x-12`}>
            <div className="lg:col-span-5">
              <EnTeteSection eyebrow={t.faq.eyebrow} title={t.faq.title} />
            </div>
            <div className="lg:col-span-7 border-t-2 border-indigo divide-y divide-indigo/15">
              {t.faq.items.map((f) => (
                <details key={f.q} className="py-5 group">
                  <summary className="cursor-pointer text-lg font-extrabold text-indigo leading-snug list-none [&::-webkit-details-marker]:hidden flex justify-between gap-4">
                    {f.q}
                    <span className="text-teal text-2xl leading-none font-medium group-open:rotate-45 transition-transform" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 text-indigo/75 leading-relaxed">{f.r}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={`${LARGE} ${SECTION} text-center`}>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05] text-indigo mb-10">{t.fin.title}</h2>
          <a href="/plan" className="btn btn-primary">{t.fin.cta}</a>
        </section>
      </main>

      {/* Les liens légaux sur la page de vente (B-PL-8, audit du 03/11/2026 : les mentions accessibles de chaque page), dans le
          pied indigo du site (components/PageLegale.tsx, LiensLegaux). */}
      <footer className="bg-indigo-dark text-white/70 text-sm">
        <nav aria-label="Informations légales" className={`${LARGE} py-8 flex flex-wrap gap-x-6 gap-y-2`}>
          <a href="/mentions-legales" className="hover:text-white">Mentions légales</a>
          <a href="/cgv" className="hover:text-white">Conditions générales de vente</a>
          <a href="/confidentialite" className="hover:text-white">Confidentialité</a>
        </nav>
      </footer>
    </div>
  );
}
