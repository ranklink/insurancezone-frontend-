
create type public.app_role as enum ('admin','agent');
create type public.policy_type as enum ('Health','Life','Term','Motor','Two-wheeler','Travel','Home','Other');
create type public.payment_frequency as enum ('Yearly','Half-yearly','Quarterly','Monthly');
create type public.policy_status as enum ('Active','Renewal Due','Overdue','Renewed','Lapsed','Cancelled');
create type public.call_outcome as enum ('Connected','No Answer','Busy','Wrong Number','Call Back Later');
create type public.call_response as enum ('Will Renew','Needs Time','Not Interested','Switched Insurer','Already Renewed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  phone text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Read own or admin reads all profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'agent');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  alt_phone text,
  email text,
  address text,
  date_of_birth date,
  notes text,
  assigned_agent_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index customers_agent_idx on public.customers (assigned_agent_id);
create index customers_phone_idx on public.customers (phone);
grant select, insert, update, delete on public.customers to authenticated;
grant all on public.customers to service_role;
alter table public.customers enable row level security;
create policy "Customers select" on public.customers for select to authenticated
  using (assigned_agent_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Customers insert" on public.customers for insert to authenticated
  with check (assigned_agent_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Customers update" on public.customers for update to authenticated
  using (assigned_agent_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')))
  with check (assigned_agent_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Customers delete" on public.customers for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.policies (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  policy_number text not null unique,
  insurer_name text not null,
  policy_type public.policy_type not null default 'Other',
  plan_name text,
  sum_assured numeric(14,2),
  premium_amount numeric(14,2) not null default 0,
  payment_frequency public.payment_frequency not null default 'Yearly',
  start_date date not null,
  renewal_date date not null,
  status public.policy_status not null default 'Active',
  vehicle_or_insured_details text,
  document_url text,
  created_at timestamptz not null default now(),
  constraint renewal_after_start check (renewal_date > start_date)
);
create index policies_customer_idx on public.policies (customer_id);
create index policies_renewal_idx on public.policies (renewal_date);
grant select, insert, update, delete on public.policies to authenticated;
grant all on public.policies to service_role;
alter table public.policies enable row level security;
create policy "Policies select" on public.policies for select to authenticated
  using (customer_id in (select id from public.customers));
create policy "Policies insert" on public.policies for insert to authenticated
  with check (customer_id in (select id from public.customers));
create policy "Policies update" on public.policies for update to authenticated
  using (customer_id in (select id from public.customers)) with check (customer_id in (select id from public.customers));
create policy "Policies delete" on public.policies for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.call_logs (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  agent_id uuid default auth.uid() references public.profiles(id) on delete set null,
  called_at timestamptz not null default now(),
  outcome public.call_outcome not null,
  response public.call_response,
  next_followup_date date,
  notes text
);
create index call_logs_policy_idx on public.call_logs (policy_id, called_at desc);
create index call_logs_customer_idx on public.call_logs (customer_id);
create index call_logs_agent_idx on public.call_logs (agent_id);
grant select, insert, update, delete on public.call_logs to authenticated;
grant all on public.call_logs to service_role;
alter table public.call_logs enable row level security;
create policy "Calls select" on public.call_logs for select to authenticated
  using (customer_id in (select id from public.customers));
create policy "Calls insert" on public.call_logs for insert to authenticated
  with check (customer_id in (select id from public.customers) and agent_id = (select auth.uid()));
create policy "Calls delete" on public.call_logs for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.policy_terms (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies(id) on delete cascade,
  start_date date not null,
  renewal_date date not null,
  premium_amount numeric(14,2) not null,
  renewed_by uuid default auth.uid(),
  renewed_at timestamptz not null default now()
);
create index policy_terms_policy_idx on public.policy_terms (policy_id);
grant select, insert on public.policy_terms to authenticated;
grant all on public.policy_terms to service_role;
alter table public.policy_terms enable row level security;
create policy "Terms select" on public.policy_terms for select to authenticated
  using (policy_id in (select id from public.policies));
create policy "Terms insert" on public.policy_terms for insert to authenticated
  with check (policy_id in (select id from public.policies));

-- Mark renewed: archive current term, roll the policy forward. Runs as the caller (RLS applies).
create or replace function public.mark_policy_renewed(_policy_id uuid, _new_renewal_date date, _new_premium numeric)
returns void language plpgsql security invoker set search_path = public as $$
declare p public.policies;
begin
  select * into p from public.policies where id = _policy_id;
  if not found then raise exception 'Policy not found'; end if;
  if _new_renewal_date <= p.renewal_date then raise exception 'New renewal date must be after the current renewal date'; end if;
  insert into public.policy_terms (policy_id, start_date, renewal_date, premium_amount)
    values (p.id, p.start_date, p.renewal_date, p.premium_amount);
  update public.policies set start_date = p.renewal_date, renewal_date = _new_renewal_date,
    premium_amount = _new_premium, status = 'Renewed' where id = p.id;
end $$;
grant execute on function public.mark_policy_renewed(uuid, date, numeric) to authenticated;

-- Daily status refresh
create or replace function public.refresh_policy_statuses()
returns void language sql security definer set search_path = public as $$
  update public.policies set status = 'Overdue'
    where status in ('Active','Renewal Due','Renewed') and renewal_date < current_date;
  update public.policies set status = 'Renewal Due'
    where status in ('Active','Renewed') and renewal_date between current_date and current_date + 30;
$$;
revoke execute on function public.refresh_policy_statuses() from public, anon, authenticated;

-- Seed
do $$
declare
  names text[] := array['Ramesh Kumar','Priya Sharma','Anil Mehta','Sunita Reddy','Vikram Singh','Kavita Iyer','Rajesh Gupta','Meena Pillai','Suresh Nair','Anjali Deshpande','Mohammed Iqbal','Lakshmi Venkatesh','Harpreet Kaur','Deepak Joshi','Fatima Shaikh'];
  phones text[] := array['+919876543210','+919812345678','+919823456789','+919834567890','+919845678901','+919856789012','+919867890123','+919878901234','+919889012345','+919890123456','+918765432109','+918754321098','+917743210987','+917732109876','+916721098765'];
  insurers text[] := array['HDFC ERGO','ICICI Lombard','LIC','Star Health','Bajaj Allianz','Tata AIG','Max Life','SBI General'];
  types public.policy_type[] := array['Health','Life','Term','Motor','Two-wheeler','Travel','Home','Health','Motor','Life']::public.policy_type[];
  offsets int[] := array[-12,-5,-2,-1,0,0,1,2,3,5,6,7,9,12,15,18,21,25,28,30,45,60,90,150,200];
  premiums numeric[] := array[18500,42000,12500,8900,3200,25000,56000,15400,9800,125000,7600,31000,4500,22000,67000,13800,2900,48000,11200,36500,19900,84000,6100,27500,15000];
  cids uuid[] := '{}';
  cid uuid; i int; rd date;
begin
  for i in 1..15 loop
    insert into public.customers (full_name, phone, email, address)
      values (names[i], phones[i], lower(replace(names[i],' ','.')) || '@example.in', 'Pune, Maharashtra')
      returning id into cid;
    cids := cids || cid;
  end loop;
  for i in 1..25 loop
    rd := current_date + offsets[i];
    insert into public.policies (customer_id, policy_number, insurer_name, policy_type, plan_name, sum_assured, premium_amount, payment_frequency, start_date, renewal_date, status)
    values (cids[((i-1) % 15) + 1], 'RD-' || lpad((10000 + i*37)::text, 6, '0'),
      insurers[((i-1) % 8) + 1], types[((i-1) % 10) + 1], 'Standard plan', premiums[i] * 20, premiums[i], 'Yearly',
      rd - 365, rd,
      case when offsets[i] < 0 then 'Overdue' when offsets[i] <= 30 then 'Renewal Due' else 'Active' end::public.policy_status);
  end loop;
end $$;
