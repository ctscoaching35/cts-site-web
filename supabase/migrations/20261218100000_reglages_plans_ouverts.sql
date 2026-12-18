-- CTS — l'interrupteur de la vente des plans (décision 697 du coach). À exécuter une fois dans le projet Supabase :
-- SQL Editor, coller ce fichier, Run. La ligne naît FERMÉE : rien ne devient visible. Sans ce fichier, tout reste fermé.
--
-- Pour OUVRIR la vente (le jour venu), dans le SQL Editor :
--   update public.reglages set valeur = true, modifie_le = now() where cle = 'plans_ouverts';
-- Pour la REFERMER :
--   update public.reglages set valeur = false, modifie_le = now() where cle = 'plans_ouverts';
-- Le site suit en moins d'une minute, sans nouvelle mise en ligne.

create table public.reglages (
  cle text primary key,
  valeur boolean not null default false,
  modifie_le timestamptz not null default now()
);

-- Aucune règle d'accès : seul le serveur du site (clé de service) lit la table.
alter table public.reglages enable row level security;
revoke all on public.reglages from anon, authenticated;

insert into public.reglages (cle, valeur) values ('plans_ouverts', false);
