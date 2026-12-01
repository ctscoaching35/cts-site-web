// L'attente entre deux pages de l'app (retour du coach du 20/10/2026 : « des lenteurs quand on clique ») : dès le clic, la
// page suivante montre sa forme (le bandeau, puis les cartes), les onglets restent en place ; son contenu arrive dès qu'il
// est prêt.
export default function Chargement() {
  return (
    <main className="mx-auto max-w-2xl pb-6" aria-busy="true" aria-label="Chargement">
      <div className="h-44 rounded-b-[28px] bg-indigo animate-pulse" />
      <div className="px-4 pt-4 space-y-3.5">
        <div className="h-28 rounded-[20px] bg-white border border-indigo/[0.06] animate-pulse" />
        <div className="h-28 rounded-[20px] bg-white border border-indigo/[0.06] animate-pulse" />
      </div>
    </main>
  );
}
