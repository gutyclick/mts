begin;
-- Private, owner-approved economics. Never grant this table to browser roles.
create table public.catalog_price_policy (
 plan_id text primary key,
 regular_cents integer not null check(regular_cents>0 and regular_cents%100=0),
 sale_cents integer check(sale_cents>0 and sale_cents%100=0 and sale_cents<regular_cents),
 provider_cost_usd numeric(12,4) not null check(provider_cost_usd>=0),
 aliada_cents integer not null check(aliada_cents>0 and aliada_cents%50=0),
 socio_cents integer not null check(socio_cents>0 and socio_cents%50=0),
 premium_cents integer not null check(premium_cents>0 and premium_cents%50=0),
 offer_key text check(offer_key in ('','Ancla','A','B','C','D')),
 visible boolean not null, public_metadata jsonb not null,
 check(not visible or (regular_cents>=premium_cents and (sale_cents is null or sale_cents>=premium_cents)))
);
create table public.catalog_offer_config(id boolean primary key default true check(id),config jsonb not null);
alter table public.catalog_price_policy enable row level security;
alter table public.catalog_offer_config enable row level security;
revoke all on public.catalog_price_policy,public.catalog_offer_config from public,anon,authenticated,service_role;
grant select on public.catalog_price_policy,public.catalog_offer_config to service_role;

create function public.catalog_offer_end(p_group text,p_now timestamptz default now()) returns timestamptz
language plpgsql stable security definer set search_path='' as $$
declare r jsonb;d date:=(p_now at time zone 'America/Panama')::date;y integer;sy integer;s date;e date;
begin
 select config->'groups'->p_group into r from public.catalog_offer_config where id;
 if r is null or not coalesce((r->>'enabled')::boolean,false) then return null;end if;
 if coalesce((r->>'always')::boolean,false) then return 'infinity'::timestamptz;end if;
 y:=extract(year from d)::integer;sy:=y;
 if r->>'start'>r->>'end' and to_char(d,'MM-DD')<=r->>'end' then sy:=y-1;end if;
 s:=(sy::text||'-'||(r->>'start'))::date;
 e:=((sy+case when r->>'start'>r->>'end' then 1 else 0 end)::text||'-'||(r->>'end'))::date;
 if d between s and e then return (e+1)::timestamp at time zone 'America/Panama';end if;
 return null;
end;$$;
create function public.catalog_effective_price(p_id text) returns integer language sql stable security definer set search_path='' as $$
 select case when x.sale_cents is not null and public.catalog_offer_end(x.offer_key) is not null then x.sale_cents else x.regular_cents end
 from public.catalog_price_policy x where x.plan_id=p_id and x.visible
$$;
create function public.catalog_import_approved(p_rows jsonb,p_config jsonb,p_bindings jsonb default '[]') returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 20000 then raise exception 'invalid_catalog';end if;
 if p_config->>'timeZone'<>'America/Panama' or p_config->'groups' is null then raise exception 'invalid_calendar';end if;
 -- A single transaction replaces the complete allowlist. Unknown SKUs remain unpublishable.
 delete from public.catalog_price_policy;
 insert into public.catalog_price_policy select * from jsonb_to_recordset(p_rows) as x(plan_id text,regular_cents integer,sale_cents integer,provider_cost_usd numeric,aliada_cents integer,socio_cents integer,premium_cents integer,offer_key text,visible boolean,public_metadata jsonb);
 insert into public.catalog_offer_config(id,config) values(true,p_config) on conflict(id) do update set config=excluded.config;
 if exists(select 1 from jsonb_to_recordset(p_bindings) as b(plan_id text,amount_cents integer) left join public.catalog_price_policy x on x.plan_id=b.plan_id where x.plan_id is null or b.amount_cents is distinct from x.regular_cents) then raise exception 'invalid_stripe_binding';end if;
 insert into public.stripe_catalog_prices(plan_id,product_id,price_id,amount_cents,currency,livemode)
 select b.plan_id,b.product_id,b.price_id,b.amount_cents,b.currency,b.livemode from jsonb_to_recordset(p_bindings) as b(plan_id text,product_id text,price_id text,amount_cents integer,currency text,livemode boolean)
 on conflict(plan_id,livemode) do update set product_id=excluded.product_id,price_id=excluded.price_id,amount_cents=excluded.amount_cents,currency=excluded.currency,updated_at=now();
 update public.catalog_plans p set retail_price_cents=x.regular_cents,is_published=x.visible from public.catalog_price_policy x where x.plan_id=p.id;
 update public.catalog_plans p set is_published=false where not exists(select 1 from public.catalog_price_policy x where x.plan_id=p.id and x.visible);
 update public.catalog_destinations d set is_published=exists(select 1 from public.catalog_plans p where p.destination_slug=d.slug and p.is_published);
 get diagnostics n=row_count;return n;
end;$$;
create function public.catalog_enforce_approved() returns trigger language plpgsql security definer set search_path='' as $$
declare x public.catalog_price_policy;
begin
 if not exists(select 1 from public.catalog_price_policy) then return new;end if;
 select * into x from public.catalog_price_policy where plan_id=new.id;
 new.is_published:=coalesce(x.visible,false) and (not(x.public_metadata ? 'dataGb') or new.data_gb=(x.public_metadata->>'dataGb')::numeric) and (not(x.public_metadata ? 'days') or new.days=(x.public_metadata->>'days')::integer) and (not(x.public_metadata ? 'code') or new.coverage_code=x.public_metadata->>'code');
 if x.plan_id is not null then new.retail_price_cents:=x.regular_cents;end if;
 return new;
end;$$;
create trigger catalog_enforce_approved before insert or update on public.catalog_plans for each row execute function public.catalog_enforce_approved();

create view public.catalog_effective_plans with(security_barrier=true) as
 select p.id,p.destination_slug,p.name,p.allowance,p.data_gb,p.days,p.kind,p.coverage_code,p.details,p.is_published,
 public.catalog_effective_price(p.id) as retail_price_cents
 from public.catalog_plans p join public.catalog_price_policy x on x.plan_id=p.id and x.visible
 join public.catalog_destinations d on d.slug=p.destination_slug and d.is_published
 join public.provider_package_bindings b on b.plan_id=p.id and b.is_available and b.provider_slug=p.id and b.days=p.days
 left join public.catalog_plan_merchandising m on m.plan_id=p.id
 where p.is_published and coalesce(m.visibility,'auto')<>'hide' and not coalesce(m.incident_block,false);
revoke all on public.catalog_effective_plans from public,anon,authenticated;
grant select on public.catalog_effective_plans to anon,authenticated,service_role;

alter table public.checkout_order_items add regular_unit_amount integer,add provider_sku text,add provider_cost_usd numeric(12,4);
-- Existing RLS uses column grants: snapshot costs have no customer grant. Historical rows stay null.
create function public.catalog_snapshot_item() returns trigger language plpgsql security definer set search_path='' as $$
declare x public.catalog_price_policy;b public.provider_package_bindings;
begin
 if tg_op='UPDATE' then
  if new.provider_sku is distinct from old.provider_sku or new.provider_cost_usd is distinct from old.provider_cost_usd or new.regular_unit_amount is distinct from old.regular_unit_amount then raise exception 'immutable_catalog_snapshot';end if;return new;
 end if;
 select * into x from public.catalog_price_policy where plan_id=new.plan_id and visible;
 if x.plan_id is null then raise exception 'unavailable_plan';end if;
 select * into b from public.provider_package_bindings where plan_id=new.plan_id and is_available for share;
 if b.plan_id is null or b.provider_slug<>new.plan_id or b.days<>new.days then raise exception 'unavailable_plan';end if;
 if new.unit_amount<>public.catalog_effective_price(new.plan_id) then raise exception 'price_changed';end if;
 new.regular_unit_amount:=x.regular_cents;new.provider_sku:=b.provider_slug;new.provider_cost_usd:=x.provider_cost_usd;
 return new;
end;$$;
create trigger catalog_snapshot_item before insert or update on public.checkout_order_items for each row execute function public.catalog_snapshot_item();

-- Rewrite only named, reviewed routines, retaining their auth, locks, idempotency and FX validation.
do $$declare definition text;fn regprocedure;begin
 fn:='public.create_checkout_v3(boolean,uuid,uuid,text,text,boolean,text,text,text,text,integer,jsonb)'::regprocedure;
 definition:=pg_get_functiondef(fn);
 -- Stripe base binding remains the regular amount; charge effective amounts via price_data.
 definition:=replace(definition,'s.amount_cents=p.retail_price_cents','s.amount_cents=CATALOG_BASE_SENTINEL');
 definition:=replace(definition,'p.retail_price_cents','public.catalog_effective_price(p.id)');
 definition:=replace(definition,'CATALOG_BASE_SENTINEL','p.retail_price_cents');
 execute definition;
 fn:='public.enqueue_paid_esims()'::regprocedure;
 definition:=replace(pg_get_functiondef(fn),'i.*,b.provider_slug,b.volume_bytes,b.is_available','i.*,coalesce(i.provider_sku,b.provider_slug) as provider_slug,b.volume_bytes,(b.is_available and (i.provider_sku is null or b.provider_slug=i.provider_sku)) as is_available');execute definition;
 fn:='public.simcoins_validate_snapshot(uuid,text,jsonb,uuid)'::regprocedure;
 definition:=replace(pg_get_functiondef(fn),'p.retail_price_cents','public.catalog_effective_price(p.id)');execute definition;
 fn:='public.coupon_financial_snapshot(uuid,jsonb,text,uuid)'::regprocedure;
 definition:=replace(pg_get_functiondef(fn),'p.retail_price_cents','public.catalog_effective_price(p.id)');execute definition;
end$$;

-- Reject stacking at quote creation AND reservation, including previously issued coupons.
alter function public.coupon_financial_snapshot(uuid,jsonb,text,uuid) rename to catalog_original_coupon_financial_snapshot;
revoke all on function public.catalog_original_coupon_financial_snapshot(uuid,jsonb,text,uuid) from public,anon,authenticated,service_role;
create function public.coupon_financial_snapshot(p_coupon uuid,p_lines jsonb,p_currency text,p_fx_quote uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from jsonb_array_elements(p_lines) l join public.catalog_price_policy x on x.plan_id=l->>'planId' where x.sale_cents is not null and public.catalog_offer_end(x.offer_key) is not null) then raise exception 'coupon_offer_not_stackable';end if;
 return public.catalog_original_coupon_financial_snapshot(p_coupon,p_lines,p_currency,p_fx_quote);
end;$$;
-- All new preparation paths already call this guard (regular, coupons, SimCoins).
revoke all on function public.coupon_financial_snapshot(uuid,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.coupon_financial_snapshot(uuid,jsonb,text,uuid) to service_role;
create or replace function public.catalog_assert_order_available(p_order uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.checkout_order_items i left join public.catalog_price_policy x on x.plan_id=i.plan_id left join public.catalog_plan_merchandising m on m.plan_id=i.plan_id where i.order_id=p_order and (not coalesce(x.visible,false) or coalesce(m.incident_block,false) or m.visibility='hide' or i.unit_amount is distinct from public.catalog_effective_price(i.plan_id))) then raise exception 'price_changed';end if;
 if exists(select 1 from public.checkout_order_items i join public.catalog_price_policy x on x.plan_id=i.plan_id join public.coupon_usage_reservations c on c.order_id=i.order_id where i.order_id=p_order and x.sale_cents is not null and public.catalog_offer_end(x.offer_key) is not null) then raise exception 'coupon_offer_not_stackable';end if;
end;$$;
-- Cap future settings edits too, not only the initial program value.
update public.simcoins_program_settings set max_redeem_bps=least(max_redeem_bps,500);
alter table public.simcoins_program_settings add constraint approved_simcoins_max check(max_redeem_bps<=500);

alter table public.b2b_organizations add pricing_tier text not null default 'aliada' check(pricing_tier in ('aliada','socio','premium'));
create function public.catalog_set_b2b_tier(p_actor uuid,p_company uuid,p_tier text) returns void language plpgsql security definer set search_path='' as $$
declare old_tier text;
begin
 if not exists(select 1 from public.admin_memberships where user_id=p_actor) then raise exception 'admin_required';end if;
 select pricing_tier into old_tier from public.b2b_organizations where id=p_company for update;
 if not found then raise exception 'company_required';end if;
 update public.b2b_organizations set pricing_tier=p_tier where id=p_company;
 insert into public.b2b_audit_logs(company_id,actor,action,entity_id,before_value,after_value) values(p_company,p_actor,'pricing_tier',p_company,jsonb_build_object('tier',old_tier),jsonb_build_object('tier',p_tier));
end;$$;
-- Replace USD-integer-only constraints with the CSV's approved $0.50 steps.
alter table public.b2b_tariffs drop constraint b2b_tariffs_unit_cents_check;
alter table public.b2b_tariffs add check(unit_cents between 100 and 99999900 and unit_cents%50=0);
alter table public.b2b_orders drop constraint b2b_orders_unit_cents_check;
alter table public.b2b_orders add check(unit_cents>0 and unit_cents%50=0);
alter table public.b2b_orders add provider_cost_usd numeric(12,4);
create function public.catalog_b2b_price(p_plan text,p_company uuid) returns integer language sql stable security definer set search_path='' as $$
 select case o.pricing_tier when 'premium' then x.premium_cents when 'socio' then x.socio_cents else x.aliada_cents end from public.catalog_price_policy x join public.b2b_organizations o on o.id=p_company where x.plan_id=p_plan and x.visible
$$;
do $$declare definition text;begin
 definition:=pg_get_functiondef(coalesce(to_regprocedure('public.b2b_admin_legacy_records(uuid)'),to_regprocedure('public.b2b_admin_records(uuid)')));
 definition:=replace(definition,'select o.id,o.name,o.status,o.created_at,','select o.id,o.name,o.status,o.created_at,o.pricing_tier,');execute definition;
 definition:=pg_get_functiondef('public.b2b_catalog(uuid,text)'::regprocedure);
 definition:=replace(definition,'''days'',p.days)', '''days'',p.days,''net_price_cents'',public.catalog_b2b_price(p.id,p_company),''suggested_price_cents'',public.catalog_effective_price(p.id),''pricing_tier'',(select pricing_tier from public.b2b_organizations where id=p_company))');
 execute definition;
 definition:=pg_get_functiondef('public.b2b_commerce_admin(uuid,text,jsonb)'::regprocedure);
 definition:=replace(definition,'if t.id is null and p_value->>''unit_cents'' is null then raise exception ''tariff_required'';end if;','');
 definition:=replace(definition,'v_price:=coalesce((p_value->>''unit_cents'')::integer,t.unit_cents);','v_price:=public.catalog_b2b_price(r.plan_id,r.company_id);');
 definition:=replace(definition,'v_price%100','v_price%50');execute definition;
end$$;
create function public.catalog_b2b_snapshot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.provider_slug<>new.plan_id or new.unit_cents is distinct from public.catalog_b2b_price(new.plan_id,new.company_id) then raise exception 'price_changed';end if;
 select provider_cost_usd into new.provider_cost_usd from public.catalog_price_policy where plan_id=new.plan_id;
 return new;
end;$$;
create trigger catalog_b2b_snapshot before insert on public.b2b_orders for each row execute function public.catalog_b2b_snapshot();

revoke all on function public.catalog_offer_end(text,timestamptz),public.catalog_effective_price(text),public.catalog_import_approved(jsonb,jsonb,jsonb),public.catalog_enforce_approved(),public.catalog_snapshot_item(),public.catalog_b2b_price(text,uuid),public.catalog_b2b_snapshot() from public,anon,authenticated;
grant execute on function public.catalog_import_approved(jsonb,jsonb,jsonb),public.catalog_effective_price(text),public.catalog_offer_end(text,timestamptz) to service_role;
grant execute on function public.catalog_effective_price(text) to anon,authenticated;
revoke all on function public.catalog_set_b2b_tier(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.catalog_set_b2b_tier(uuid,uuid,text) to service_role;
commit;
