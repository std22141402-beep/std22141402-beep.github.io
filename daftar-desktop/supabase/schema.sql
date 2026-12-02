-- دفتر · قاعدة السحابة (Supabase / PostgreSQL)
-- شغّل هذا الملف مرة وحدة: Supabase ← SQL Editor ← الصق ← Run
-- كل محل إله «رمز محل» و«رمز سري». البيانات ما تنقرا إلا بالرمز السري (عن طريق الدوال تحت)،
-- والجداول نفسها مقفولة (Row Level Security) بدون أي صلاحية مباشرة.

create extension if not exists pgcrypto;

create table if not exists public.daftar_shops (
  shop        text primary key check (length(shop) between 1 and 64),
  secret_hash text not null,
  created_at  timestamptz not null default now()
);

create sequence if not exists public.daftar_rev;

create table if not exists public.daftar_docs (
  shop       text   not null references public.daftar_shops(shop) on delete cascade,
  col        text   not null check (col in ('items','parties','inv','vou','exp','chq','app')),
  id         text   not null check (length(id) between 1 and 64),
  data       jsonb,
  deleted    boolean not null default false,
  rev        bigint not null default nextval('public.daftar_rev'),
  updated_at timestamptz not null default now(),
  primary key (shop, col, id)
);
create index if not exists daftar_docs_rev on public.daftar_docs (shop, rev);

alter table public.daftar_shops enable row level security;
alter table public.daftar_docs  enable row level security;
revoke all on public.daftar_shops, public.daftar_docs from anon, authenticated;

-- التحقق من المحل: أول مرة يُستعمل رمز محل جديد ينسجل برمزه السري، وبعدها لازم نفس الرمز
create or replace function public.daftar_auth(p_shop text, p_secret text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  if p_shop is null or length(trim(p_shop)) = 0 or p_secret is null or length(p_secret) < 6 then
    raise exception 'bad_secret';
  end if;
  select secret_hash into h from daftar_shops where shop = p_shop;
  if h is null then
    insert into daftar_shops(shop, secret_hash) values (p_shop, crypt(p_secret, gen_salt('bf')))
    on conflict (shop) do nothing;
    select secret_hash into h from daftar_shops where shop = p_shop;
  end if;
  if h <> crypt(p_secret, h) then
    raise exception 'bad_secret';
  end if;
end $$;

-- سحب اللي تغيّر بعد رقم معيّن (2000 سجل بالمرة)
create or replace function public.daftar_pull(p_shop text, p_secret text, p_since bigint default 0)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r jsonb; mx bigint;
begin
  perform daftar_auth(p_shop, p_secret);
  with x as (
    select col, id, data, deleted, rev from daftar_docs
    where shop = p_shop and rev > coalesce(p_since, 0) and not (coalesce(p_since, 0) = 0 and deleted)
    order by rev limit 2000
  )
  select coalesce(jsonb_agg(jsonb_build_object('col', col, 'id', id, 'data', data, 'deleted', deleted) order by rev), '[]'::jsonb),
         max(rev)
    into r, mx from x;
  if mx is null or jsonb_array_length(r) < 2000 then
    select greatest(coalesce(max(rev), 0), coalesce(p_since, 0)) into mx from daftar_docs where shop = p_shop;
  end if;
  return jsonb_build_object('seq', mx, 'rows', r);
end $$;

-- إرسال التغييرات (إضافة / تعديل / حذف)
create or replace function public.daftar_push(p_shop text, p_secret text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare e jsonb; n int := 0; del boolean;
begin
  perform daftar_auth(p_shop, p_secret);
  for e in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    if (e->>'col') not in ('items','parties','inv','vou','exp','chq','app') or coalesce(e->>'id', '') = '' then
      continue;
    end if;
    del := coalesce((e->>'deleted')::boolean, false) or e->'data' is null or jsonb_typeof(e->'data') = 'null';
    insert into daftar_docs(shop, col, id, data, deleted, rev, updated_at)
    values (p_shop, e->>'col', e->>'id', case when del then null else e->'data' end, del, nextval('daftar_rev'), now())
    on conflict (shop, col, id) do update
      set data = excluded.data, deleted = excluded.deleted, rev = excluded.rev, updated_at = now()
      where daftar_docs.data is distinct from excluded.data or daftar_docs.deleted is distinct from excluded.deleted;
    n := n + 1;
  end loop;
  return jsonb_build_object('n', n, 'seq', (select coalesce(max(rev), 0) from daftar_docs where shop = p_shop));
end $$;

-- استرجاع نسخة احتياطية: كل سجلات المحل تنحذف وبعدها الجهاز يرفع النسخة
create or replace function public.daftar_reset(p_shop text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  perform daftar_auth(p_shop, p_secret);
  update daftar_docs set data = null, deleted = true, rev = nextval('daftar_rev'), updated_at = now()
   where shop = p_shop and not deleted;
  return jsonb_build_object('seq', (select coalesce(max(rev), 0) from daftar_docs where shop = p_shop));
end $$;

revoke all on function public.daftar_auth(text, text) from public, anon, authenticated;
grant execute on function public.daftar_pull(text, text, bigint)  to anon, authenticated;
grant execute on function public.daftar_push(text, text, jsonb)   to anon, authenticated;
grant execute on function public.daftar_reset(text, text)         to anon, authenticated;
