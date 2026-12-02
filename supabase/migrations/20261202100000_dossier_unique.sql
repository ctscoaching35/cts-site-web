-- Déjà appliquée à la main dans Supabase le 02/12/2026 ; fichier gardé pour que le dépôt reste complet ; rejouable sans dégât.
begin; set local lock_timeout = '5s';
alter table public.athletes_coaches add column if not exists semaine_reponse jsonb, add column if not exists semaine_forcee jsonb, add column if not exists notes_coach text;
create table if not exists public.dossier_historique (
  id bigint generated always as identity primary key, athlete_id uuid not null references public.athletes_coaches (id) on delete cascade, champ text not null, ancienne jsonb, nouvelle jsonb,
  par text not null check (par in ('athlete','coach','dimanche','nolio','demande','site','reprise')), par_compte uuid references public.comptes (id) on delete set null, le timestamptz not null default now());
create index if not exists dossier_historique_champ on public.dossier_historique (athlete_id, champ, le desc);
alter table public.dossier_historique enable row level security; drop policy if exists "dossier_historique : le coach lit ceux des siens" on public.dossier_historique;
create policy "dossier_historique : le coach lit ceux des siens" on public.dossier_historique for select to authenticated
  using (exists (select 1 from public.athletes_coaches a where a.id = dossier_historique.athlete_id and a.coach_id = (select auth.uid())));
create or replace view public.dossier_dernieres with (security_invoker = true) as
  select distinct on (athlete_id, champ) athlete_id, champ, par, le from public.dossier_historique order by athlete_id, champ, le desc, id desc;
revoke all on public.dossier_historique, public.dossier_dernieres from anon, authenticated; grant select on public.dossier_historique, public.dossier_dernieres to authenticated;
-- L'écriture unique : change un champ et le trace, d'un seul geste (rien n'est tracé si la valeur rangée ne change pas).
create or replace function public.modifier_dossier(p_athlete uuid, p_champ text, p_valeur jsonb, p_par text, p_compte uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_avant jsonb; v_apres jsonb; v_cle text; v_profil jsonb;
begin
  if p_valeur = 'null'::jsonb then p_valeur := null; end if;
  select profil into v_profil from public.athletes_coaches where id = p_athlete for update;
  if not found then raise exception 'athlète inconnu du dossier : %', p_athlete; end if;
  if p_champ ~ '^profil\.[a-z0-9_]+$' then
    v_cle := substr(p_champ, 8);
    if jsonb_typeof(v_profil) is distinct from 'object' then
      if p_valeur is null then return; else raise exception 'profil vide : écrire d''abord le champ « profil » en entier (%)', p_champ; end if; end if;
    v_avant := v_profil -> v_cle; v_apres := p_valeur;
    update public.athletes_coaches set profil = case when p_valeur is null then v_profil - v_cle else jsonb_set(v_profil, array[v_cle], p_valeur) end where id = p_athlete;
  elsif p_champ in ('profil','fc_seuil1','fc_seuil2','vc_ms','d_prime_m','v_seuil1_ms','reperes_sources','semaine_reponse','semaine_forcee','notes_coach') then
    execute format('select to_jsonb(%I) from public.athletes_coaches where id = $1', p_champ) into v_avant using p_athlete;
    execute format('update public.athletes_coaches set %1$I = (jsonb_populate_record(null::public.athletes_coaches, jsonb_build_object(%1$L, $2))).%1$I where id = $1 returning to_jsonb(%1$I)',
      p_champ) into v_apres using p_athlete, p_valeur;
  else raise exception 'champ inconnu du dossier : %', p_champ; end if;
  v_avant := nullif(v_avant, 'null'::jsonb); v_apres := nullif(v_apres, 'null'::jsonb);
  if v_avant is distinct from v_apres then insert into public.dossier_historique (athlete_id, champ, ancienne, nouvelle, par, par_compte) values (p_athlete, p_champ, v_avant, v_apres, p_par, p_compte); end if;
end $$;
revoke all on function public.modifier_dossier(uuid, text, jsonb, text, uuid) from public, anon, authenticated; grant execute on function public.modifier_dossier(uuid, text, jsonb, text, uuid) to service_role;
-- Reprise 1 : sa dernière réponse connue, la plus récente de plans.ses_jours (« du ») et de etat_moteur.derniere_reponse (« date »). Jamais d'écrasement.
update public.athletes_coaches a set semaine_reponse = r.rep from (
  select distinct on (athlete_id) athlete_id, rep from (
    select c.athlete_id, p.ses_jours->>'du' as le, 2 as rang, jsonb_build_object('le', p.ses_jours->>'du', 'jours', p.ses_jours->'jours', 'jour_sl', p.ses_jours->'jour_sl', 'nb_seances', p.ses_jours->'nb_seances') as rep
      from public.coaching c join public.plans p on p.id = c.plan_id where jsonb_typeof(p.ses_jours) = 'object'
    union all
    select c.athlete_id, p.etat_moteur#>>'{derniere_reponse,date}', 1, jsonb_build_object('le', p.etat_moteur#>>'{derniere_reponse,date}', 'jours', p.etat_moteur#>'{derniere_reponse,jours}',
      'jour_sl', p.etat_moteur#>'{derniere_reponse,jour_sl}', 'nb_seances', p.etat_moteur#>'{derniere_reponse,nb_seances}')
      from public.coaching c join public.plans p on p.id = c.plan_id where jsonb_typeof(p.etat_moteur->'derniere_reponse') = 'object'
  ) t where athlete_id is not null and le ~ '^\d{4}-\d{2}-\d{2}' order by athlete_id, left(le, 10) desc, rang) r
where a.id = r.athlete_id and a.semaine_reponse is null;
-- Reprise 2 : une ligne « reprise » par champ rempli, datée au mieux, seulement si ce champ n'a encore aucune ligne.
insert into public.dossier_historique (athlete_id, champ, nouvelle, par, le)
select a.id, k.champ, k.val, 'reprise', case when k.quand ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])' then left(k.quand, 10)::date::timestamptz else a.cree_le end
from public.athletes_coaches a cross join lateral (values ('fc_seuil1', to_jsonb(a.fc_seuil1), a.reperes_sources#>>'{fc_seuil1,le}'),
  ('fc_seuil2', to_jsonb(a.fc_seuil2), a.reperes_sources#>>'{fc_seuil2,le}'), ('vc_ms', to_jsonb(a.vc_ms), a.reperes_sources#>>'{vc_ms,le}'), ('d_prime_m', to_jsonb(a.d_prime_m), a.reperes_sources#>>'{d_prime_m,le}'), ('v_seuil1_ms', to_jsonb(a.v_seuil1_ms), a.reperes_sources#>>'{v_seuil1_ms,le}'),
  ('semaine_reponse', a.semaine_reponse, a.semaine_reponse->>'le')) k(champ, val, quand)
where k.val is not null and k.val <> 'null'::jsonb and not exists (select 1 from public.dossier_historique h where h.athlete_id = a.id and h.champ = k.champ);
insert into public.dossier_historique (athlete_id, champ, nouvelle, par, le)
select a.id, 'profil.' || e.key, e.value, 'reprise', a.cree_le from public.athletes_coaches a
  cross join lateral jsonb_each(case when jsonb_typeof(a.profil) = 'object' then a.profil else '{}'::jsonb end) e
where e.value <> 'null'::jsonb and not exists (select 1 from public.dossier_historique h where h.athlete_id = a.id and h.champ in ('profil', 'profil.' || e.key));
commit;
