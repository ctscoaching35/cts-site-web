import Reveal from './Reveal';
import { appOffre, espace } from '@/lib/content';
import { modeAppGratuite } from '@/lib/app/gratuitRegles';

// Le bloc de l'accueil qui présente l'app gratuite, entre « À propos » et l'offre (maquette validée le 09/12/2026, dans la DA du
// site). Seulement quand l'app est ouverte à tous (APP_GRATUITE=ouvert) : sinon il mènerait à un écran de connexion.
export default function BlocApp() {
  if (modeAppGratuite() !== 'ouvert') return null;
  const b = appOffre;
  return (
    <section id="app" className="bg-sand py-24 lg:py-36 overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 lg:px-10 grid lg:grid-cols-[3fr,2fr] gap-16 items-center">
        <div>
          <Reveal>
            <span className="eyebrow text-teal block mb-4">{b.eyebrow}</span>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="text-indigo text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05] mb-6">{b.title}</h2>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="text-indigo/70 text-lg lg:text-xl leading-relaxed mb-10">{b.subtitle}</p>
            <ul className="space-y-6 mb-10">
              {b.points.map((p) => (
                <li key={p.titre} className="border-l-2 border-teal pl-5">
                  <h3 className="text-indigo text-lg font-extrabold mb-1">{p.titre}</h3>
                  <p className="text-indigo/70 leading-relaxed">{p.texte}</p>
                </li>
              ))}
            </ul>
            <a href={espace.href} className="btn btn-primary">{b.cta} →</a>
            <p className="mt-4 text-sm text-indigo/60">{b.note}</p>
          </Reveal>
        </div>

        {/* Un aperçu dessiné de l'accueil de l'app : du décor, que les lecteurs d'écran ne lisent pas. */}
        <Reveal delay={0.2}>
          <div aria-hidden className="mx-auto w-[280px] rounded-[2.5rem] bg-indigo p-3 shadow-2xl">
            <div className="rounded-[2rem] bg-sand overflow-hidden">
              <div className="bg-indigo text-white px-5 pt-8 pb-6">
                <span className="eyebrow text-teal-light block mb-2 !text-[10px]">{b.apercu.surtitre}</span>
                <div className="text-xl font-extrabold leading-tight">{b.apercu.course}</div>
                <div className="text-xs text-white/70 mt-1">{b.apercu.mesure}</div>
                <div className="mt-3 text-6xl font-black text-teal-light leading-none">
                  {b.apercu.jours}<span className="ml-2 text-xs font-bold tracking-cts uppercase text-white/70">jours</span>
                </div>
              </div>
              <div className="p-3 pb-6 space-y-2">
                {b.apercu.outils.map((o) => (
                  <div key={o} className="flex items-center justify-between gap-2 bg-white px-3 py-3 text-xs font-bold text-indigo">
                    {o}<span className="text-teal">›</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
