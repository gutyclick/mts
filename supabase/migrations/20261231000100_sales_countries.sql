begin;
-- Two-letter country only, derived by the host from the connection. Never an IP address or a city.
create table public.checkout_order_countries(
 order_id uuid primary key references public.checkout_orders(id) on delete cascade,
 country text not null check(country ~ '^[A-Z]{2}$'),created_at timestamptz not null default now()
);
alter table public.checkout_order_countries enable row level security;
revoke all on public.checkout_order_countries from public,anon,authenticated;
grant all on public.checkout_order_countries to service_role;
-- Inherits the 30-day cleanup and withdrawal of its consenting session.
alter table public.analytics_cohorts add column country text check(country ~ '^[A-Z]{2}$');

create function public.admin_country_analytics(p_actor uuid,p_days integer default 30) returns jsonb language plpgsql security definer set search_path='' as $$
declare since_time timestamptz:=now()-make_interval(days=>greatest(1,least(coalesce(p_days,30),30)));
begin
 if not exists(select 1 from public.admin_memberships where user_id=p_actor)then raise exception 'admin_required';end if;
 return (with sales as (
  select c.country,count(*) orders,sum(o.amount_total) gross from public.checkout_orders o
  left join public.checkout_order_countries c on c.order_id=o.id
  where o.livemode and o.status='paid' and coalesce(o.paid_at,o.created_at)>=since_time group by c.country
 ),visits as (
  select country,count(*) sessions from public.analytics_cohorts where created_at>=since_time group by country
 ) select coalesce(jsonb_agg(jsonb_build_object('country',x.country,'orders',x.orders,'grossCents',x.gross,'sessions',x.sessions)
   order by x.orders desc,x.sessions desc,x.country nulls last),'[]'::jsonb)
  from (select coalesce(s.country,v.country) country,coalesce(s.orders,0) orders,coalesce(s.gross,0) gross,coalesce(v.sessions,0) sessions
   from sales s full join visits v on coalesce(v.country,'')=coalesce(s.country,''))x);
end;$$;
revoke all on function public.admin_country_analytics(uuid,integer) from public,anon,authenticated;
grant execute on function public.admin_country_analytics(uuid,integer) to service_role;
commit;
