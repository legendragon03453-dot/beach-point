-- =========================================================
-- BEACH POINT — banco de dados (Supabase / Postgres)
-- Rode inteiro no SQL Editor do Supabase. Pode rodar de novo
-- sem perder dados (usa "if not exists" / "or replace").
-- =========================================================
create extension if not exists pgcrypto;

-- ---------- administradores ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  email text,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- ---------- conteúdo do site (CMS chave → JSON) ----------
create table if not exists public.site_content (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- segredos (só o servidor lê: tokens do Bling etc.) ----------
create table if not exists public.secrets (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- produtos ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  brand text,
  cat text not null default 'acessorios',
  price numeric(10,2) not null default 0,
  old_price numeric(10,2),
  tag text,
  description text,
  images text[] not null default '{}',
  variants jsonb, -- {"label":"Peso e Balance","items":[{"name":"316 - 25.3","price":null,"stock":null}]}
  specs jsonb not null default '[]'::jsonb,
  stock int,
  active boolean not null default true,
  featured boolean not null default false,
  relevance int not null default 0,
  sort int not null default 0,
  weight_kg numeric(6,3) not null default 0.5,
  dims jsonb not null default '{"h":10,"w":30,"l":60}'::jsonb,
  external_url text,
  shopify_id text, -- ID do produto na Shopify = content_ids do Pixel do Meta (catálogo)
  bling_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_cat_idx on public.products (cat);

-- ---------- cupons ----------
create table if not exists public.coupons (
  code text primary key,
  type text not null default 'percent' check (type in ('percent','fixed','shipping')),
  value numeric(10,2) not null default 0,
  min_order numeric(10,2) not null default 0,
  max_uses int,
  uses int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  description text,
  created_at timestamptz not null default now()
);

-- ---------- pedidos ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  user_id uuid references auth.users on delete set null,
  customer jsonb not null default '{}'::jsonb,
  address jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  shipping_service jsonb,
  total numeric(10,2) not null default 0,
  coupon text,
  status text not null default 'pending' check (status in ('pending','paid','preparing','shipped','delivered','canceled','refunded')),
  payment jsonb,
  mp_preference_id text,
  mp_payment_id text,
  tracking text,
  notes text,
  bling_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_user_idx on public.orders (user_id);

-- ---------- avaliações / comentários ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_slug text not null,
  user_id uuid references auth.users on delete set null,
  name text not null,
  rating int not null check (rating between 1 and 5),
  title text,
  body text not null,
  fit text check (fit in ('pequeno','verdadeiro','grande')),
  photos text[] not null default '{}',
  verified boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  helpful int not null default 0,
  reply text,
  created_at timestamptz not null default now()
);
create index if not exists reviews_product_idx on public.reviews (product_slug, status);
create table if not exists public.review_votes (
  review_id uuid references public.reviews on delete cascade,
  voter text not null,
  primary key (review_id, voter)
);

-- ---------- blog ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text,
  cover text,
  cover_alt text,
  category text,
  author jsonb,
  blocks jsonb not null default '[]'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published')),
  featured boolean not null default false,
  hidden boolean not null default false,
  read_time text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- newsletter ----------
create table if not exists public.subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- ---------- analytics ----------
create table if not exists public.events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  visitor text,
  session text,
  type text not null,
  path text,
  ref text,
  data jsonb,
  x numeric,
  y numeric,
  vw int,
  dh int,
  device text,
  browser text,
  os text,
  country text,
  region text,
  city text
);
create index if not exists events_ts_idx on public.events (ts desc);
create index if not exists events_type_ts_idx on public.events (type, ts desc);
create index if not exists events_path_idx on public.events (path, type);

-- ---------- updated_at automático ----------
create or replace function public.touch() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['products','orders','posts','site_content'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s; create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch();', t);
  end loop;
end $$;

-- =========================================================
-- SEGURANÇA (RLS)
-- =========================================================
alter table public.admins enable row level security;
alter table public.site_content enable row level security;
alter table public.secrets enable row level security;
alter table public.products enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;
alter table public.review_votes enable row level security;
alter table public.posts enable row level security;
alter table public.subscribers enable row level security;
alter table public.events enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy admins_admin on public.admins for all using (public.is_admin()) with check (public.is_admin());

create policy content_read on public.site_content for select using (true);
create policy content_admin on public.site_content for all using (public.is_admin()) with check (public.is_admin());
-- secrets: nenhuma policy = só a chave secreta do servidor acessa

create policy products_read on public.products for select using (active or public.is_admin());
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy coupons_admin on public.coupons for all using (public.is_admin()) with check (public.is_admin());

create policy orders_own on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy orders_admin on public.orders for all using (public.is_admin()) with check (public.is_admin());

create policy reviews_read on public.reviews for select using (status = 'approved' or user_id = auth.uid() or public.is_admin());
create policy reviews_insert on public.reviews for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and helpful = 0 and verified = false and reply is null);
create policy reviews_admin on public.reviews for all using (public.is_admin()) with check (public.is_admin());

create policy posts_read on public.posts for select using ((status = 'published' and not hidden) or public.is_admin());
create policy posts_admin on public.posts for all using (public.is_admin()) with check (public.is_admin());

create policy subs_insert on public.subscribers for insert with check (true);
create policy subs_admin on public.subscribers for all using (public.is_admin()) with check (public.is_admin());

create policy events_admin on public.events for select using (public.is_admin());
create policy events_admin_del on public.events for delete using (public.is_admin());

-- voto "útil" sem login (1 por visitante)
create or replace function public.vote_review(p_review uuid, p_voter text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into review_votes(review_id, voter) values (p_review, left(p_voter, 64)) on conflict do nothing;
  if found then update reviews set helpful = helpful + 1 where id = p_review and status = 'approved'; end if;
  select helpful into n from reviews where id = p_review;
  return coalesce(n, 0);
end $$;
grant execute on function public.vote_review(uuid, text) to anon, authenticated;

-- resumo público das avaliações por produto (para estrelas nos cards)
create or replace function public.review_stats() returns table(product_slug text, avg numeric, total bigint)
language sql stable security definer set search_path = public as
$$ select product_slug, round(avg(rating)::numeric, 1), count(*) from reviews where status = 'approved' group by product_slug $$;
grant execute on function public.review_stats() to anon, authenticated;

-- =========================================================
-- ANALYTICS (só administradores)
-- =========================================================
create or replace function public.admin_analytics(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(p_days, 1)); res jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  with ev as (select * from events where ts >= since)
  select jsonb_build_object(
    'pageviews', (select count(*) from ev where type = 'pageview'),
    'visitors', (select count(distinct visitor) from ev where type = 'pageview'),
    'sessions', (select count(distinct session) from ev where type = 'pageview'),
    'online', (select count(distinct visitor) from events where ts >= now() - interval '5 minutes'),
    'avg_time', (select coalesce(round(avg(t)), 0) from (select session, max((data->>'t')::numeric) t from ev where type = 'leave' group by session) s),
    'bounce', (select coalesce(round(100.0 * count(*) filter (where n = 1) / nullif(count(*), 0)), 0) from (select session, count(*) n from ev where type = 'pageview' group by session) s),
    'daily', (select coalesce(jsonb_agg(d order by d->>'day'), '[]') from (select jsonb_build_object('day', to_char(date_trunc('day', ts at time zone 'America/Sao_Paulo'), 'YYYY-MM-DD'), 'views', count(*), 'visitors', count(distinct visitor)) d from ev where type = 'pageview' group by date_trunc('day', ts at time zone 'America/Sao_Paulo')) x),
    'pages', (select coalesce(jsonb_agg(p), '[]') from (select jsonb_build_object('path', path, 'views', count(*), 'visitors', count(distinct visitor)) p from ev where type = 'pageview' group by path order by count(*) desc limit 15) x),
    'refs', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('ref', coalesce(nullif(ref, ''), 'Direto'), 'visits', count(distinct session)) r from ev where type = 'pageview' and (data->>'first')::boolean is true group by coalesce(nullif(ref, ''), 'Direto') order by count(distinct session) desc limit 10) x),
    'devices', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('k', coalesce(device, '?'), 'n', count(distinct visitor)) r from ev where type = 'pageview' group by device order by 2 desc) x),
    'browsers', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('k', coalesce(browser, '?'), 'n', count(distinct visitor)) r from ev where type = 'pageview' group by browser order by count(distinct visitor) desc limit 6) x),
    'countries', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('k', coalesce(country, '?'), 'n', count(distinct visitor)) r from ev where type = 'pageview' group by country order by count(distinct visitor) desc limit 10) x),
    'cities', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('k', coalesce(city, '?') || coalesce(' · ' || region, ''), 'n', count(distinct visitor)) r from ev where type = 'pageview' and city is not null group by city, region order by count(distinct visitor) desc limit 10) x),
    'products', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('slug', data->>'slug', 'clicks', count(*) filter (where type = 'product_click'), 'views', count(*) filter (where type = 'product_view'), 'carts', count(*) filter (where type = 'add_to_cart')) r from ev where type in ('product_click','product_view','add_to_cart') and data ? 'slug' group by data->>'slug' order by count(*) desc limit 15) x),
    'funnel', jsonb_build_object(
      'visit', (select count(distinct session) from ev where type = 'pageview'),
      'product', (select count(distinct session) from ev where type = 'product_view'),
      'cart', (select count(distinct session) from ev where type = 'add_to_cart'),
      'checkout', (select count(distinct session) from ev where type = 'checkout'),
      'paid', (select count(*) from orders where created_at >= since and status in ('paid','preparing','shipped','delivered'))),
    'scroll', (select coalesce(jsonb_agg(r order by (r->>'depth')::int), '[]') from (select jsonb_build_object('depth', d, 'n', count(*)) r from (select session, path, max((data->>'depth')::int) d from ev where type = 'scroll' group by session, path) s group by d) x),
    'exits', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('path', path, 'n', count(*)) r from (select distinct on (session) session, path from ev where type = 'pageview' order by session, ts desc) s group by path order by count(*) desc limit 8) x),
    'searches', (select coalesce(jsonb_agg(r), '[]') from (select jsonb_build_object('q', lower(data->>'q'), 'n', count(*)) r from ev where type = 'search' and length(data->>'q') > 1 group by lower(data->>'q') order by count(*) desc limit 10) x)
  ) into res;
  return res;
end $$;

create or replace function public.admin_heatmap(p_path text, p_days int default 30, p_device text default 'desktop') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'clicks', (select coalesce(jsonb_agg(jsonb_build_array(round(x, 4), round(y, 5))), '[]') from (select x, y from events where type = 'click' and path = p_path and device = p_device and ts >= now() - make_interval(days => p_days) order by ts desc limit 20000) c),
    'moves', (select coalesce(jsonb_agg(jsonb_build_array(round(x, 4), round(y, 5))), '[]') from (select x, y from events where type = 'move' and path = p_path and device = p_device and ts >= now() - make_interval(days => p_days) order by ts desc limit 20000) c),
    'scroll', (select coalesce(jsonb_agg(jsonb_build_object('depth', d, 'n', n) order by d), '[]') from (select d, count(*) n from (select session, max((data->>'depth')::int) d from events where type = 'scroll' and path = p_path and device = p_device and ts >= now() - make_interval(days => p_days) group by session) s group by d) z),
    'attention', (select coalesce(jsonb_agg(jsonb_build_object('band', b, 'secs', s) order by b), '[]') from (select least(floor(y * 20), 19)::int b, count(*) * 5 s from events where type = 'dwell' and path = p_path and device = p_device and ts >= now() - make_interval(days => p_days) group by 1) a),
    'sessions', (select count(distinct session) from events where type = 'pageview' and path = p_path and device = p_device and ts >= now() - make_interval(days => p_days))
  );
end $$;
grant execute on function public.admin_analytics(int) to authenticated;
grant execute on function public.admin_heatmap(text, int, text) to authenticated;

-- =========================================================
-- STORAGE (imagens)
-- =========================================================
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public) values ('reviews', 'reviews', true) on conflict (id) do update set public = true;

drop policy if exists media_read on storage.objects;
drop policy if exists media_admin on storage.objects;
drop policy if exists reviews_read on storage.objects;
drop policy if exists reviews_upload on storage.objects;
create policy media_read on storage.objects for select using (bucket_id in ('media', 'reviews'));
create policy media_admin on storage.objects for all using (bucket_id in ('media', 'reviews') and public.is_admin()) with check (bucket_id in ('media', 'reviews') and public.is_admin());
create policy reviews_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'reviews' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- permissões (projetos novos não concedem sozinhos; a RLS continua valendo) ----------
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on public.products, public.site_content, public.reviews, public.posts to anon;
grant insert on public.subscribers to anon;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
-- Avaliações: o servidor decide status/verificado (o cliente não consegue forjar)
create or replace function public.review_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare auto boolean;
begin
  select coalesce((value->>'reviews_auto_approve')::boolean, false) into auto from site_content where key = 'store';
  new.helpful := 0;
  new.reply := null;
  new.created_at := now();
  new.photos := coalesce(new.photos[1:4], '{}');
  new.verified := exists (
    select 1 from orders o, jsonb_array_elements(o.items) it
    where o.user_id = new.user_id and o.status in ('paid','preparing','shipped','delivered') and it->>'slug' = new.product_slug);
  new.status := case when coalesce(auto, false) then 'approved' else 'pending' end;
  return new;
end $$;
drop trigger if exists review_before_insert on public.reviews;
create trigger review_before_insert before insert on public.reviews for each row
  when (current_user in ('authenticated', 'anon')) execute function public.review_before_insert();
drop policy if exists reviews_insert on public.reviews;
create policy reviews_insert on public.reviews for insert to authenticated with check (user_id = auth.uid());

-- ---------- características para o "Encontre sua raquete" + CRM ----------
alter table public.products add column if not exists attrs jsonb not null default '{}'::jsonb;
create table if not exists public.crm (
  email text primary key, name text, phone text, tags text[] not null default '{}',
  stage text not null default 'lead', notes text, prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.crm enable row level security;
drop policy if exists crm_admin on public.crm;
create policy crm_admin on public.crm for all using (public.is_admin()) with check (public.is_admin());
grant all on public.crm to service_role;
grant select, insert, update, delete on public.crm to authenticated;

-- 2026-11-22: variações (ex.: peso e balance de cada raquete)
alter table public.products add column if not exists variants jsonb;
alter table public.products add column if not exists shopify_id text;
