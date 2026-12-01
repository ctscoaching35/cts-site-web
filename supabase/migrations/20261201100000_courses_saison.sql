-- CTS — l'app, lot 1 : « Ta saison », le calendrier de courses (maquette validée par le coach le 30/11/2026). À exécuter une
-- fois dans le projet Supabase : SQL Editor, coller ce fichier, Run. Sans lui, l'app fonctionne : l'ajout de course est
-- masqué.
--
-- courses_saison : les courses qu'une personne pose sur sa saison (compte gratuit ou coaché). Chacun lit et écrit les
-- siennes ; effacées avec le compte. dossier_id : le dossier de course (courses_gratuites) que la ligne reprend ; s'il est
-- supprimé, la course reste au calendrier.

create table public.courses_saison (
  id uuid primary key default gen_random_uuid(),
  compte_id uuid not null references public.comptes (id) on delete cascade,
  nom text not null check (char_length(nom) between 1 and 80),
  course_date date not null,
  distance_km numeric(6, 2) check (distance_km is null or distance_km > 0),
  dplus_m integer check (dplus_m is null or dplus_m >= 0),
  principale boolean not null default false,
  inscription text check (inscription in ('avenir', 'ouvertes', 'tirage', 'attente', 'dossard', 'paspris')),
  ouverture_le timestamp without time zone,
  lien text check (lien is null or (lien ~* '^https?://' and char_length(lien) <= 500)),
  temps_s integer check (temps_s is null or temps_s > 0),
  rang integer check (rang is null or rang > 0),
  partants integer check (partants is null or partants > 0),
  dossier_id uuid references public.courses_gratuites (id) on delete set null,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
create index courses_saison_compte on public.courses_saison (compte_id);
comment on table public.courses_saison is
  'Les courses posées sur « Ta saison » : nom, date, distance, D+, principale ou secondaire, état d''inscription, date '
  'd''ouverture et lien saisis par la personne, et son résultat (temps, classement).';

alter table public.courses_saison enable row level security;

create policy "courses_saison : chacun lit les siennes" on public.courses_saison
  for select to authenticated using (compte_id = (select auth.uid()));
create policy "courses_saison : chacun ajoute les siennes" on public.courses_saison
  for insert to authenticated with check (compte_id = (select auth.uid()));
create policy "courses_saison : chacun modifie les siennes" on public.courses_saison
  for update to authenticated using (compte_id = (select auth.uid())) with check (compte_id = (select auth.uid()));
create policy "courses_saison : chacun efface les siennes" on public.courses_saison
  for delete to authenticated using (compte_id = (select auth.uid()));
