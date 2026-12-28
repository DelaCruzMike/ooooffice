-- Departments, their roles, and permissions per company (shared/company.ts).
-- Additive: the old columns stay and keep their meaning, so the server from before this change goes on working.
-- Apply before the server that uses it. No names of people in here: this repository is public.
begin;
create table if not exists public.companies (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  -- Departments, their roles, and what the leading roles may do. Null: the starting structure in shared/company.ts.
  structure jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
insert into public.companies (id, name) values ('creator-support-ph', 'Creator Support PH OPC') on conflict (id) do nothing;
alter table public.companies enable row level security;
-- Like every other table: only the office server reads or writes this, never a browser.
revoke all on public.companies from anon, authenticated;
grant all on public.companies to service_role;

alter table public.memberships
  add column if not exists company text not null default 'creator-support-ph' references public.companies(id),
  add column if not exists company_role text not null default 'member' check (char_length(company_role) between 1 and 40),
  add column if not exists company_wide boolean not null default false;
create index if not exists memberships_company on public.memberships (company);
-- Everybody keeps exactly what they have today: administrators were responsible for the whole company, and still are.
update public.memberships set company_role = 'owner' where role = 'owner' and company_role = 'member';
update public.memberships set company_role = 'smm', company_wide = true where role = 'administrator' and company_role = 'member';
update public.memberships set company_role = 'floor-manager' where role = 'member' and company_role = 'member' and cardinality(managed_floors) > 0;
-- What used to be called a department on floor 3 is a role in the social media department now.
update public.memberships set company_role = case department when 'Creator Support' then 'csm' when 'Editors' then 'editor' when 'Quality Assurance' then 'sm-qa' when 'Posters' then 'poster' end
  where company_role = 'member' and department in ('Creator Support','Editors','Quality Assurance','Posters');
update public.memberships set department = 'Social Media / Marketing'
  where role <> 'owner' and department in ('Social Media Managers','Creator Support','Editors','Creator Distribution Team','Quality Assurance','Posters');

-- Saves a company's structure if nobody else changed it meanwhile, and lets people and rooms follow a new name, all or nothing.
-- Returns the new version, or null when somebody was faster. `renames`: [{from, to, people}], see shared/company.ts.
create or replace function public.save_company(company_id text, new_structure jsonb, expected integer, renames jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare r record; saved integer;
begin
  update public.companies set structure = new_structure, version = version + 1, updated_at = now()
    where id = company_id and version = expected returning version into saved;
  if saved is null then return null; end if;
  for r in select x."from" as old_name, x."to" as new_name, x.people from jsonb_to_recordset(coalesce(renames, '[]'::jsonb)) as x("from" text, "to" text, people boolean) loop
    if r.people then
      update public.memberships set department = r.new_name where company = company_id and department = r.old_name;
    end if;
    update public.office_config set value = jsonb_set(value, '{department}', to_jsonb(r.new_name))
      where key like 'room:%' and value->>'department' = r.old_name;
  end loop;
  return saved;
end $$;
revoke all on function public.save_company(text, jsonb, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_company(text, jsonb, integer, jsonb) to service_role;
commit;
