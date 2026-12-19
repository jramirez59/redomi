-- =====================================================================
-- RDM · REPOSITORIO DOCUMENTAL MINERO · Script único para Supabase
-- Pegar COMPLETO en Supabase > SQL Editor > New query > Run (una sola vez)
-- =====================================================================
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------- TABLAS ----------
create table if not exists public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, email text,
  role text not null default 'autorizado' check (role in ('admin_general','admin_cuentas','responsable_area','autorizado','invitado')),
  active boolean not null default false,
  can_manage_accounts boolean not null default false,
  created_at timestamptz not null default now());
create table if not exists public.areas(id uuid primary key default gen_random_uuid(), name text not null unique, description text, active boolean not null default true);
create table if not exists public.departments(id uuid primary key default gen_random_uuid(), area_id uuid not null references public.areas(id), name text not null, active boolean not null default true, unique(area_id,name));
create table if not exists public.user_permissions(id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id), area_id uuid not null references public.areas(id), unique(user_id,area_id));
create table if not exists public.guest_access(id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.profiles(id), valid_from timestamptz not null default now(), valid_until timestamptz not null, active boolean not null default true);
create table if not exists public.folders(id uuid primary key default gen_random_uuid(), parent_id uuid references public.folders(id), area_id uuid references public.areas(id), name text not null, visible boolean not null default true, created_by uuid references public.profiles(id), created_at timestamptz not null default now());
create table if not exists public.documents(
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.folders(id),
  area_id uuid references public.areas(id),
  department_id uuid references public.departments(id),
  title text not null, code text, description text, doc_type text,
  status text not null default 'pendiente' check (status in ('pendiente','publicado','retirado','oculto')),
  current_version_id uuid,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('spanish', coalesce(title,'')||' '||coalesce(code,'')||' '||coalesce(description,''))) stored);
create table if not exists public.document_versions(
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id),
  version_number int not null default 0,
  storage_path text not null unique, file_name text not null, file_type text, file_size bigint,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  status text not null default 'pendiente' check (status in ('pendiente','aprobada','rechazada','sustituida')),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz, comments text,
  unique(document_id,version_number));
do $$ begin
  alter table public.documents add constraint documents_current_version_fk foreign key (current_version_id) references public.document_versions(id);
exception when duplicate_object then null; end $$;
create table if not exists public.document_approvals(id uuid primary key default gen_random_uuid(), version_id uuid not null references public.document_versions(id), reviewer_id uuid references public.profiles(id), decision text not null check (decision in ('aprobada','rechazada')), comments text, approved_at timestamptz not null default now());
create table if not exists public.document_keywords(id uuid primary key default gen_random_uuid(), document_id uuid not null references public.documents(id), keyword text not null);
create table if not exists public.locations(id uuid primary key default gen_random_uuid(), name text not null, description text, parent_id uuid references public.locations(id), active boolean not null default true);
create table if not exists public.document_locations(document_id uuid not null references public.documents(id), location_id uuid not null references public.locations(id), primary key(document_id,location_id));
create table if not exists public.guest_document_access(id uuid primary key default gen_random_uuid(), guest_user_id uuid not null references public.profiles(id), document_id uuid not null references public.documents(id), active boolean not null default true, unique(guest_user_id,document_id));
create table if not exists public.document_publications(id uuid primary key default gen_random_uuid(), document_id uuid not null references public.documents(id), version_id uuid not null references public.document_versions(id), published_by uuid references public.profiles(id), published_at timestamptz not null default now());
create table if not exists public.audit_logs(id bigint generated always as identity primary key, user_id uuid references public.profiles(id), action text not null, entity text, entity_id uuid, created_at timestamptz not null default now());

create index if not exists idx_doc_search on public.documents using gin(search);
create index if not exists idx_doc_title_trgm on public.documents using gin(title gin_trgm_ops);
create index if not exists idx_kw_trgm on public.document_keywords using gin(keyword gin_trgm_ops);
create index if not exists idx_doc_folder on public.documents(folder_id);
create index if not exists idx_ver_doc on public.document_versions(document_id);
create index if not exists idx_folder_parent on public.folders(parent_id);

-- ---------- FUNCIONES DE SEGURIDAD ----------
create or replace function public.is_active() returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and (p.role<>'invitado' or exists(
    select 1 from public.guest_access g where g.user_id=p.id and g.active and now() between g.valid_from and g.valid_until))) $$;
create or replace function public.my_role() returns text language sql stable security definer set search_path=public as $$
  select case when public.is_active() then (select role from public.profiles where id=auth.uid()) end $$;
create or replace function public.is_admin_general() returns boolean language sql stable security definer set search_path=public as $$ select coalesce(public.my_role()='admin_general',false) $$;
create or replace function public.can_manage_accounts() returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.my_role()='admin_cuentas' or (public.my_role()='admin_general' and (select can_manage_accounts from public.profiles where id=auth.uid())),false) $$;
create or replace function public.has_area(a uuid) returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.my_role() in ('admin_general','responsable_area','autorizado')
   and (a is null or public.my_role()='admin_general' or exists(select 1 from public.user_permissions up where up.user_id=auth.uid() and up.area_id=a)),false) $$;
create or replace function public.guest_can(doc uuid) returns boolean language sql stable security definer set search_path=public as $$
  select coalesce(public.my_role()='invitado' and exists(select 1 from public.guest_document_access g where g.guest_user_id=auth.uid() and g.document_id=doc and g.active),false) $$;
create or replace function public.needs_setup() returns boolean language sql stable security definer set search_path=public as $$ select not exists(select 1 from public.profiles) $$;

-- ---------- TRIGGERS ----------
-- El primer usuario que se registra es el administrador inicial. Los demás nacen inactivos.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare first_user boolean;
begin
  select not exists(select 1 from public.profiles) into first_user;
  insert into public.profiles(id,email,full_name,role,active,can_manage_accounts)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',new.email),case when first_user then 'admin_general' else 'autorizado' end,first_user,first_user);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.guard_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and new.id=auth.uid() and (new.role<>old.role or new.active<>old.active or new.can_manage_accounts<>old.can_manage_accounts) then
    raise exception 'Nadie puede cambiar su propio rol o estado'; end if;
  if new.role='admin_general' and old.role<>'admin_general' and not public.is_admin_general() then
    raise exception 'Solo el administrador general puede crear otro administrador general'; end if;
  if new.can_manage_accounts<>old.can_manage_accounts and not public.is_admin_general() then
    raise exception 'No permitido'; end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

create or replace function public.set_version_number() returns trigger language plpgsql security definer set search_path=public as $$
begin new.version_number := coalesce((select max(version_number) from public.document_versions where document_id=new.document_id),0)+1; return new; end $$;
drop trigger if exists set_version_number on public.document_versions;
create trigger set_version_number before insert on public.document_versions for each row execute function public.set_version_number();

create or replace function public.audit_trigger() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb;
begin
  r := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into public.audit_logs(user_id,action,entity,entity_id) values(auth.uid(),tg_op,tg_table_name,(r->>'id')::uuid);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['documents','document_versions','folders','user_permissions','profiles','guest_access','guest_document_access','areas','departments','locations'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_trigger()', t);
  end loop; end $$;

-- ---------- OPERACIONES PROTEGIDAS (solo por aquí se aprueba o cambia estado) ----------
create or replace function public.review_version(p_version uuid, p_decision text, p_comments text default null) returns void language plpgsql security definer set search_path=public as $$
declare v public.document_versions; old_id uuid;
begin
  if not public.is_admin_general() then raise exception 'Solo el administrador general puede aprobar o rechazar'; end if;
  if p_decision not in ('aprobada','rechazada') then raise exception 'Decisión inválida'; end if;
  select * into v from public.document_versions where id=p_version for update;
  if not found or v.status<>'pendiente' then raise exception 'La versión no está pendiente'; end if;
  update public.document_versions set status=p_decision, reviewed_by=auth.uid(), reviewed_at=now(), comments=p_comments where id=p_version;
  insert into public.document_approvals(version_id,reviewer_id,decision,comments) values(p_version,auth.uid(),p_decision,p_comments);
  if p_decision='aprobada' then
    select current_version_id into old_id from public.documents where id=v.document_id;
    if old_id is not null then update public.document_versions set status='sustituida' where id=old_id; end if;
    update public.documents set current_version_id=p_version, status='publicado' where id=v.document_id;
    insert into public.document_publications(document_id,version_id,published_by) values(v.document_id,p_version,auth.uid());
  end if;
  insert into public.audit_logs(user_id,action,entity,entity_id) values(auth.uid(),upper(p_decision),'document_versions',p_version);
end $$;

create or replace function public.set_document_status(p_doc uuid, p_status text) returns void language plpgsql security definer set search_path=public as $$
declare d public.documents;
begin
  select * into d from public.documents where id=p_doc;
  if not found then raise exception 'Documento no encontrado'; end if;
  if p_status='oculto' and not (public.is_admin_general() or (public.my_role()='responsable_area' and public.has_area(d.area_id))) then raise exception 'No permitido'; end if;
  if p_status in ('retirado','publicado') and not public.is_admin_general() then raise exception 'Solo el administrador general puede retirar o publicar'; end if;
  if p_status not in ('oculto','retirado','publicado') then raise exception 'Estado inválido'; end if;
  if p_status='publicado' and d.current_version_id is null then raise exception 'No hay versión aprobada para publicar'; end if;
  update public.documents set status=p_status where id=p_doc;
end $$;

create or replace function public.set_folder_visible(p_folder uuid, p_visible boolean) returns void language plpgsql security definer set search_path=public as $$
declare f public.folders;
begin
  select * into f from public.folders where id=p_folder;
  if not found or not (public.is_admin_general() or (public.my_role()='responsable_area' and public.has_area(f.area_id) and f.area_id is not null)) then raise exception 'No permitido'; end if;
  update public.folders set visible=p_visible where id=p_folder;
end $$;

-- ---------- SEGURIDAD (RLS) ----------
do $$ declare t text; begin
  foreach t in array array['profiles','areas','departments','user_permissions','guest_access','folders','documents','document_versions','document_approvals','document_keywords','locations','document_locations','guest_document_access','document_publications','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop; end $$;
-- (sin políticas de DELETE: nada se elimina físicamente, salvo permisos de usuario)

create policy p_prof_sel on public.profiles for select to authenticated using (id=auth.uid() or public.can_manage_accounts() or public.is_admin_general());
create policy p_prof_upd on public.profiles for update to authenticated using (public.can_manage_accounts() and id<>auth.uid()) with check (public.can_manage_accounts() and id<>auth.uid());

create policy p_area_sel on public.areas for select to authenticated using (public.my_role() is not null);
create policy p_area_ins on public.areas for insert to authenticated with check (public.can_manage_accounts() or public.is_admin_general());
create policy p_area_upd on public.areas for update to authenticated using (public.can_manage_accounts() or public.is_admin_general());
create policy p_dep_sel on public.departments for select to authenticated using (public.my_role() is not null);
create policy p_dep_ins on public.departments for insert to authenticated with check (public.can_manage_accounts() or public.is_admin_general());
create policy p_dep_upd on public.departments for update to authenticated using (public.can_manage_accounts() or public.is_admin_general());
create policy p_loc_sel on public.locations for select to authenticated using (public.my_role() is not null);
create policy p_loc_ins on public.locations for insert to authenticated with check (public.my_role() in ('admin_general','responsable_area'));
create policy p_loc_upd on public.locations for update to authenticated using (public.my_role() in ('admin_general','responsable_area'));

create policy p_perm_sel on public.user_permissions for select to authenticated using (user_id=auth.uid() or public.can_manage_accounts() or public.is_admin_general());
create policy p_perm_ins on public.user_permissions for insert to authenticated with check (public.can_manage_accounts());
create policy p_perm_del on public.user_permissions for delete to authenticated using (public.can_manage_accounts());

create policy p_gacc_sel on public.guest_access for select to authenticated using (user_id=auth.uid() or public.can_manage_accounts() or public.is_admin_general());
create policy p_gacc_ins on public.guest_access for insert to authenticated with check (public.can_manage_accounts());
create policy p_gacc_upd on public.guest_access for update to authenticated using (public.can_manage_accounts());
create policy p_gdoc_sel on public.guest_document_access for select to authenticated using (guest_user_id=auth.uid() or public.is_admin_general() or public.can_manage_accounts());
create policy p_gdoc_ins on public.guest_document_access for insert to authenticated with check (public.is_admin_general());
create policy p_gdoc_upd on public.guest_document_access for update to authenticated using (public.is_admin_general());

create policy p_fold_sel on public.folders for select to authenticated using (public.is_admin_general() or (public.my_role() in ('responsable_area','autorizado') and public.has_area(area_id) and (visible or public.my_role()='responsable_area')));
create policy p_fold_ins on public.folders for insert to authenticated with check (created_by=auth.uid() and (public.is_admin_general() or (public.my_role()='responsable_area' and area_id is not null and public.has_area(area_id))));

create policy p_doc_sel on public.documents for select to authenticated using (
  public.is_admin_general()
  or (public.my_role()='responsable_area' and public.has_area(area_id))
  or (public.my_role()='autorizado' and public.has_area(area_id) and status='publicado')
  or (public.my_role()='invitado' and status='publicado' and public.guest_can(id)));
create policy p_doc_ins on public.documents for insert to authenticated with check (
  public.my_role()='responsable_area' and public.has_area(area_id) and created_by=auth.uid() and status='pendiente' and current_version_id is null
  and area_id is not distinct from (select f.area_id from public.folders f where f.id=folder_id));

create policy p_ver_sel on public.document_versions for select to authenticated using (
  public.is_admin_general()
  or (public.my_role()='responsable_area' and exists(select 1 from public.documents d where d.id=document_id and public.has_area(d.area_id)))
  or exists(select 1 from public.documents d where d.current_version_id=document_versions.id and d.status='publicado'
      and ((public.my_role()='autorizado' and public.has_area(d.area_id)) or (public.my_role()='invitado' and public.guest_can(d.id)))));
create policy p_ver_ins on public.document_versions for insert to authenticated with check (
  public.my_role()='responsable_area' and uploaded_by=auth.uid() and status='pendiente'
  and exists(select 1 from public.documents d where d.id=document_id and public.has_area(d.area_id)));

create policy p_appr_sel on public.document_approvals for select to authenticated using (public.my_role() in ('admin_general','responsable_area') and exists(select 1 from public.document_versions v where v.id=version_id));
create policy p_pub_sel on public.document_publications for select to authenticated using (public.is_admin_general());
create policy p_kw_sel on public.document_keywords for select to authenticated using (exists(select 1 from public.documents d where d.id=document_id));
create policy p_kw_ins on public.document_keywords for insert to authenticated with check (public.my_role() in ('admin_general','responsable_area') and exists(select 1 from public.documents d where d.id=document_id));
create policy p_dl_sel on public.document_locations for select to authenticated using (exists(select 1 from public.documents d where d.id=document_id));
create policy p_dl_ins on public.document_locations for insert to authenticated with check (public.my_role() in ('admin_general','responsable_area') and exists(select 1 from public.documents d where d.id=document_id));

create policy p_aud_sel on public.audit_logs for select to authenticated using (public.is_admin_general());
create policy p_aud_ins on public.audit_logs for insert to authenticated with check (user_id=auth.uid() and action='VIEW');

-- ---------- ALMACENAMIENTO (bucket privado) ----------
insert into storage.buckets(id,name,public) values('repositorio-minero','repositorio-minero',false) on conflict (id) do nothing;
drop policy if exists rdm_read on storage.objects;
drop policy if exists rdm_insert on storage.objects;
create policy rdm_read on storage.objects for select to authenticated using (bucket_id='repositorio-minero' and exists(select 1 from public.document_versions v where v.storage_path=name));
create policy rdm_insert on storage.objects for insert to authenticated with check (bucket_id='repositorio-minero' and public.my_role()='responsable_area'
  and public.has_area(case when (storage.foldername(name))[1]='general' then null else (storage.foldername(name))[1]::uuid end));
-- (sin políticas de UPDATE/DELETE: los archivos históricos no se pueden sobrescribir ni borrar)

-- ---------- DATOS INICIALES ----------
insert into public.areas(name) values('Administración'),('Comercialización'),('Mina') on conflict do nothing;
insert into public.departments(area_id,name) select a.id,d.n from public.areas a join (values
 ('Administración','Oficina Legal'),('Administración','Contabilidad'),('Administración','Personal'),
 ('Comercialización','Comercialización'),('Comercialización','Logística'),('Comercialización','Muestreo'),
 ('Mina','Geología'),('Mina','Oficina Técnica'),('Mina','Mantenimiento')) d(area,n) on d.area=a.name on conflict do nothing;
insert into public.locations(name) select n from (values('Mina'),('Campamento'),('Planta'),('Oficina'),('Proyecto'),('Instalación')) v(n) where not exists(select 1 from public.locations);
