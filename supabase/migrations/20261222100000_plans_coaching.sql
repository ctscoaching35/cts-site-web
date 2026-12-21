-- CTS — le plan d'un coaching, gardé À PART de la ligne `plans` de l'objectif (écrite le 22/12/2026).
--
-- Le plan que le moteur écrit pour un coaché (POST /v1/plan-coaching) ne se voit que dans le Nolio du coach : il ne doit RIEN changer
-- dans l'app du coaché (objectif, course, fiche de course, saison). Il n'est donc plus gardé sur la ligne `plans` (que l'app du coaché lit),
-- mais dans cette table, une ligne par objectif. Aucune autre partie du site ne la lit : seuls la génération et l'envoi du plan d'un
-- coaching (lib/app/planCoaching.ts, lib/app/planCoachingEnvoi.ts) et le drapeau « ne rien écrire automatiquement dans son Nolio » (plansALaMain).
--
--   plan_id    l'objectif du coaché (une seule ligne par objectif) ; supprimée avec lui ;
--   donnees    le plan du moteur tel quel (date_debut, semaines, course, ...) + genere_le, version_moteur, saisie du coach,
--              et `envoi` ({ etat: 'en_cours' | 'fait', ... }) une fois le clic « Envoyer dans Nolio » fait.
--
-- Pas de politique RLS : seule la clé de service du site y accède (l'athlète ne la lit jamais).
-- À exécuter une fois dans le projet Supabase : SQL Editor, coller ce fichier, Run. Sans elle, générer le plan d'un coaching répond
-- « migration à passer » et rien d'autre ne change (l'app du coaché, l'espace coach, les passages automatiques).

begin;

create table if not exists public.plans_coaching (
  plan_id uuid primary key references public.plans (id) on delete cascade,
  donnees jsonb not null,
  cree_le timestamptz not null default now(),
  mis_a_jour_le timestamptz not null default now()
);
comment on table public.plans_coaching is
  'Le plan du moteur écrit pour un coaché (22/12/2026), gardé hors de la ligne plans que lit l''app du coaché ; envoyé dans Nolio au clic du coach, puis plus rien d''automatique.';

alter table public.plans_coaching enable row level security;

commit;
