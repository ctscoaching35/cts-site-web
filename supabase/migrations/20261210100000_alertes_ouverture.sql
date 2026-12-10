-- CTS — l'app : les alertes d'ouverture des inscriptions (demande du coach du 10/12/2026). À exécuter une fois dans le
-- projet Supabase : SQL Editor, coller ce fichier, Run. Sans lui, rien ne casse : aucune alerte ne part.
--
-- Pour chaque course du calendrier dont l'état est « inscriptions à venir » et dont l'ouverture est saisie : un e-mail la
-- veille et un moins d'une heure avant. alerte_veille_le / alerte_h1_le : l'envoi est noté (un seul de chaque) ; ils
-- repartent à zéro quand la date d'ouverture change. alerte_arretee : la personne a coupé le rappel de cette course.

alter table public.courses_saison
  add column alerte_veille_le timestamptz,
  add column alerte_h1_le timestamptz,
  add column alerte_arretee boolean not null default false;

-- Une nouvelle date d'ouverture remet les envois à zéro (le code de l'app n'a rien à faire).
create function public.courses_saison_alertes_a_zero() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.ouverture_le is distinct from old.ouverture_le then
    new.alerte_veille_le := null;
    new.alerte_h1_le := null;
  end if;
  return new;
end $$;
create trigger courses_saison_alertes_a_zero before update on public.courses_saison
  for each row execute function public.courses_saison_alertes_a_zero();
