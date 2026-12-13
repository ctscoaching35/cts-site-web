-- CTS — l'app : l'athlète retire librement ses courses (décision du coach du 13/12/2026). À exécuter une fois dans le projet
-- Supabase : SQL Editor, coller ce fichier, Run. Sans lui, rien ne casse, mais le retrait d'une course venue d'un coaching
-- ou d'une fiche répond « L'enregistrement n'a pas abouti ».
--
-- courses_retirees : une ligne par course retirée de son calendrier. Elle cache la course qui ne vit pas dans
-- courses_saison (course de préparation d'un coaching, fiche seule) et dit au coach ce qui n'est plus d'actualité.

create table public.courses_retirees (
  id uuid primary key default gen_random_uuid(),
  compte_id uuid not null references public.comptes (id) on delete cascade,
  cle text not null check (char_length(cle) between 1 and 200),
  nom text not null check (char_length(nom) between 1 and 120),
  course_date date not null,
  retiree_le timestamptz not null default now(),
  unique (compte_id, cle)
);
comment on table public.courses_retirees is 'Les courses qu''une personne a retirées de son calendrier.';

alter table public.courses_retirees enable row level security;

create policy "courses_retirees : chacun lit les siennes" on public.courses_retirees
  for select to authenticated using (compte_id = (select auth.uid()));
create policy "courses_retirees : chacun ajoute les siennes" on public.courses_retirees
  for insert to authenticated with check (compte_id = (select auth.uid()));
create policy "courses_retirees : chacun modifie les siennes" on public.courses_retirees
  for update to authenticated using (compte_id = (select auth.uid())) with check (compte_id = (select auth.uid()));
create policy "courses_retirees : chacun efface les siennes" on public.courses_retirees
  for delete to authenticated using (compte_id = (select auth.uid()));
