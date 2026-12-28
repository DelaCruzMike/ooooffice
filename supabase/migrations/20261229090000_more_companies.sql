-- Groundwork for more than one company in the building (server/companies.ts).
-- Additive; apply after 20261227090000_company_admin.sql and before the server that uses it.
-- No companies and no people are added here: this repository is public.
begin;
alter table public.companies
  -- In the list in the lobby. A company that is still being set up is only reached with its link.
  add column if not exists listed boolean not null default false,
  add column if not exists created_at timestamptz not null default now();
update public.companies set listed = true where id = 'creator-support-ph';

-- Makes somebody an owner of a company. Refused when the address is in another company; waiting at another one's door is fine.
create or replace function public.add_company_owner(company_id text, person text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if person <> lower(person) then raise exception 'lower case only'; end if;
  insert into public.memberships (email, company, role, company_role, approved, department, floors)
    values (person, company_id, 'owner', 'owner', true, '', array['1','2','3','4']) on conflict (email) do nothing;
  if found then return; end if;
  update public.memberships set company = company_id, role = 'owner', company_role = 'owner', company_wide = false, approved = true,
      access_requested = false, department = '', floors = array['1','2','3','4'], managed_floors = array[]::text[]
    where email = person and (company = company_id or (not approved and role = 'member'));
  if not found then raise exception 'belongs to another company'; end if;
end $$;
-- A new company with its first owner: both, or neither. An id that is taken: unique_violation.
create or replace function public.add_company(company_id text, company_name text, first_owner text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.companies (id, name) values (company_id, company_name);
  perform public.add_company_owner(company_id, first_owner);
end $$;

-- As before, but only the rooms of the company itself follow a new name: every company but the first has its settings under "id/".
create or replace function public.save_company(company_id text, new_structure jsonb, expected integer, renames jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare r record; saved integer; rooms text := case when company_id = 'creator-support-ph' then 'room:' else company_id || '/room:' end;
begin
  update public.companies set structure = new_structure, version = version + 1, updated_at = now()
    where id = company_id and version = expected returning version into saved;
  if saved is null then return null; end if;
  for r in select x."from" as old_name, x."to" as new_name, x.people from jsonb_to_recordset(coalesce(renames, '[]'::jsonb)) as x("from" text, "to" text, people boolean) loop
    if r.people then
      update public.memberships set department = r.new_name where company = company_id and department = r.old_name;
    end if;
    update public.office_config set value = jsonb_set(value, '{department}', to_jsonb(r.new_name))
      where starts_with(key, rooms) and value->>'department' = r.old_name;
  end loop;
  return saved;
end $$;
revoke all on function public.add_company_owner(text, text) from public, anon, authenticated;
revoke all on function public.add_company(text, text, text) from public, anon, authenticated;
revoke all on function public.save_company(text, jsonb, integer, jsonb) from public, anon, authenticated;
grant execute on function public.add_company_owner(text, text) to service_role;
grant execute on function public.add_company(text, text, text) to service_role;
grant execute on function public.save_company(text, jsonb, integer, jsonb) to service_role;
commit;
