begin;
create table public.meta_capi_grants (
 session_hash text primary key check(session_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null, created_at timestamptz not null default now()
);
create table public.meta_capi_orders (
 order_id uuid primary key references public.checkout_orders(id) on delete cascade,
 session_hash text not null references public.meta_capi_grants(session_hash) on delete cascade,
 user_data jsonb not null, attached_at timestamptz not null default now(), event_id text
);
create table public.meta_capi_events (
 event_id text primary key, session_hash text references public.meta_capi_grants(session_hash) on delete set null,
 event_name text not null check(event_name in ('ViewContent','AddToCart','InitiateCheckout','Purchase')),
 payload jsonb, state text not null default 'pending' check(state in ('pending','sending','sent','dead')),
 attempts integer not null default 0, next_attempt timestamptz not null default now(),
 lease_token uuid, lease_until timestamptz, error_code text,
 created_at timestamptz not null default now()
);
create table public.meta_capi_limits(bucket text primary key,hits integer not null,expires_at timestamptz not null);
create index meta_capi_events_due on public.meta_capi_events(next_attempt) where state in ('pending','sending');
alter table public.meta_capi_grants enable row level security;
alter table public.meta_capi_orders enable row level security;
alter table public.meta_capi_events enable row level security;
alter table public.meta_capi_limits enable row level security;
revoke all on public.meta_capi_grants,public.meta_capi_orders,public.meta_capi_events,public.meta_capi_limits from public,anon,authenticated;
grant all on public.meta_capi_grants,public.meta_capi_orders,public.meta_capi_events,public.meta_capi_limits to service_role;

create function public.meta_capi_limit(p_bucket text,p_max integer) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 insert into public.meta_capi_limits values(p_bucket,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=case when meta_capi_limits.expires_at<now() then 1 else meta_capi_limits.hits+1 end,
 expires_at=case when meta_capi_limits.expires_at<now() then now()+interval '1 hour' else meta_capi_limits.expires_at end returning hits into n;
 return n<=p_max;
end;$$;

create function public.meta_capi_consent(p_hash text,p_expires timestamptz) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_expires is null or p_expires<=now() then
  update public.meta_capi_events set payload=null,state='dead',lease_token=null,lease_until=null,error_code='withdrawn' where session_hash=p_hash and state in ('pending','sending');
  delete from public.meta_capi_grants where session_hash=p_hash;return true;
 end if;
 if p_expires>now()+interval '180 days' or p_hash !~ '^[a-f0-9]{64}$' then return false;end if;
 insert into public.meta_capi_grants(session_hash,expires_at)values(p_hash,p_expires)
 on conflict(session_hash)do update set expires_at=excluded.expires_at;return true;
end;$$;

create function public.meta_capi_attach(p_hash text,p_order uuid,p_user_data jsonb) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.meta_capi_grants where session_hash=p_hash and expires_at>now())
 or not exists(select 1 from public.checkout_orders where id=p_order and livemode and status='pending') then return false;end if;
 insert into public.meta_capi_orders(order_id,session_hash,user_data) values(p_order,p_hash,p_user_data)
 on conflict(order_id) do update set session_hash=excluded.session_hash,user_data=excluded.user_data,attached_at=now() where meta_capi_orders.event_id is null;
 return true;
end;$$;

create function public.meta_capi_enqueue(p_hash text,p_id text,p_name text,p_payload jsonb,p_order uuid default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_name not in ('ViewContent','AddToCart','InitiateCheckout','Purchase') or p_payload->>'event_id' is distinct from p_id
 or p_payload->>'event_name' is distinct from p_name or pg_column_size(p_payload)>8192 then return false;end if;
 if not exists(select 1 from public.meta_capi_grants where session_hash=p_hash and expires_at>now()) then return false;end if;
 if p_name='Purchase' then
  if p_order is null or not exists(select 1 from public.meta_capi_orders a join public.checkout_orders o on o.id=a.order_id
   where a.order_id=p_order and a.session_hash=p_hash and o.status='paid' and o.livemode and o.paid_at>now()-interval '24 hours') then return false;end if;
 elsif p_order is not null then return false;end if;
 insert into public.meta_capi_events(event_id,session_hash,event_name,payload) values(p_id,p_hash,p_name,p_payload) on conflict(event_id)do nothing;
 if p_order is not null then update public.meta_capi_orders set event_id=p_id,user_data='{}' where order_id=p_order;end if;
 return true;
end;$$;

create function public.meta_capi_paid_orders() returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]'::jsonb) from (
  select a.session_hash,a.user_data,jsonb_build_object('id',o.id,'status',o.status,'livemode',o.livemode,'created_at',o.created_at,'paid_at',o.paid_at,
   'amount_total',o.amount_total,'currency',o.currency,'payment_total',o.payment_total,'payment_currency',o.payment_currency) as purchase_order
  from public.meta_capi_orders a join public.checkout_orders o on o.id=a.order_id
  join public.meta_capi_grants g on g.session_hash=a.session_hash
  where a.event_id is null and g.expires_at>now() and a.attached_at>now()-interval '24 hours'
   and o.status='paid' and o.livemode and o.paid_at>now()-interval '24 hours' order by o.paid_at limit 25
 ) x;
$$;
create function public.meta_capi_claim() returns setof public.meta_capi_events language plpgsql security definer set search_path='' as $$
begin
 delete from public.meta_capi_grants where expires_at<=now();
 delete from public.meta_capi_orders where attached_at<now()-interval '24 hours' or event_id is not null;
 update public.meta_capi_events set payload=null,state='dead',lease_token=null,lease_until=null,error_code='expired'
  where state in ('pending','sending') and (session_hash is null or created_at<now()-interval '24 hours' or attempts>=12);
 delete from public.meta_capi_events where created_at<now()-interval '7 days';
 delete from public.meta_capi_limits where expires_at<now();
 return query with candidates as (
  select event_id from public.meta_capi_events where payload is not null and next_attempt<=now()
   and (state='pending' or (state='sending' and lease_until<now())) and session_hash is not null
   order by created_at for update skip locked limit 5
 ) update public.meta_capi_events e set state='sending',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes'
 from candidates c where e.event_id=c.event_id returning e.*;
end;$$;
create function public.meta_capi_finish(p_id text,p_lease uuid,p_outcome text,p_error text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_outcome not in ('sent','dead','retry') then return false;end if;
 update public.meta_capi_events set state=case when p_outcome='retry' then 'pending' else p_outcome end,
  payload=case when p_outcome='retry' then payload else null end,lease_token=null,lease_until=null,
  error_code=left(p_error,50), next_attempt=now()+make_interval(secs=>least(3600,60*(2^least(attempts,6))::integer))
 where event_id=p_id and state='sending' and lease_token=p_lease;return found;
end;$$;
revoke all on function public.meta_capi_limit(text,integer),public.meta_capi_consent(text,timestamptz),public.meta_capi_attach(text,uuid,jsonb),public.meta_capi_enqueue(text,text,text,jsonb,uuid),public.meta_capi_paid_orders(),public.meta_capi_claim(),public.meta_capi_finish(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.meta_capi_limit(text,integer),public.meta_capi_consent(text,timestamptz),public.meta_capi_attach(text,uuid,jsonb),public.meta_capi_enqueue(text,text,text,jsonb,uuid),public.meta_capi_paid_orders(),public.meta_capi_claim(),public.meta_capi_finish(text,uuid,text,text) to service_role;
commit;
