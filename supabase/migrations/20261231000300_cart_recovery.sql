begin;
-- One reminder for a buyer who explicitly asked for it during checkout. Separate from the news permission.
create table public.cart_recovery_settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into public.cart_recovery_settings(id)values(true);
create table public.cart_recovery_optouts(email_hash text primary key check(email_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default now());
create table public.cart_recoveries(
 id uuid primary key default gen_random_uuid(),
 browser_hash text not null check(browser_hash ~ '^[a-f0-9]{64}$'),ip_hash text not null check(length(ip_hash) between 16 and 128),
 email text not null check(length(email) between 3 and 254 and email=lower(trim(email))),email_hash text not null check(email_hash ~ '^[a-f0-9]{64}$'),
 locale text not null check(locale in ('es','en')),
 lines jsonb not null check(jsonb_typeof(lines)='array' and jsonb_array_length(lines) between 1 and 20 and pg_column_size(lines)<8192),
 consent_version text not null check(consent_version='cart-reminder-v1'),consent_at timestamptz not null default now(),
 state text not null default 'waiting' check(state in ('waiting','sent','cancelled','review')),
 next_attempt_at timestamptz not null,attempts integer not null default 0 check(attempts>=0),first_attempt_at timestamptz,
 lease_token uuid,lease_until timestamptz,email_id text,sent_at timestamptz,restored_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create unique index cart_recoveries_browser_idx on public.cart_recoveries(browser_hash) where state='waiting';
create index cart_recoveries_due_idx on public.cart_recoveries(next_attempt_at) where state='waiting';
create index cart_recoveries_email_idx on public.cart_recoveries(email_hash,sent_at);
create index cart_recoveries_ip_idx on public.cart_recoveries(ip_hash,created_at);
alter table public.cart_recovery_settings enable row level security;
alter table public.cart_recovery_optouts enable row level security;
alter table public.cart_recoveries enable row level security;
revoke all on public.cart_recovery_settings,public.cart_recovery_optouts,public.cart_recoveries from public,anon,authenticated;
grant all on public.cart_recovery_settings,public.cart_recovery_optouts,public.cart_recoveries to service_role;

create function public.cart_recovery_save(p_browser text,p_ip text,p_email text,p_locale text,p_lines jsonb,p_version text) returns boolean language plpgsql security definer set search_path='' as $$
declare clean text:=lower(trim(p_email));hashed text:=encode(sha256(convert_to(lower(trim(p_email)),'UTF8')),'hex');
begin
 if not exists(select 1 from public.cart_recovery_settings where id and enabled)then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('cart-recovery:'||p_browser,0));
 if exists(select 1 from public.cart_recovery_optouts where email_hash=hashed)then return true;end if;
 -- A cart already being sent is left alone; the next change starts after it finishes.
 if exists(select 1 from public.cart_recoveries where browser_hash=p_browser and state='waiting' and lease_until>now())then return true;end if;
 if not exists(select 1 from public.cart_recoveries where browser_hash=p_browser and state='waiting')
  and (select count(*) from public.cart_recoveries where ip_hash=p_ip and created_at>now()-interval '1 hour')>=5 then return false;end if;
 insert into public.cart_recoveries(browser_hash,ip_hash,email,email_hash,locale,lines,consent_version,next_attempt_at)
 values(p_browser,p_ip,clean,hashed,p_locale,p_lines,p_version,now()+interval '1 hour')
 on conflict(browser_hash) where state='waiting' do update set email=excluded.email,email_hash=excluded.email_hash,locale=excluded.locale,lines=excluded.lines,
  consent_version=excluded.consent_version,consent_at=now(),updated_at=now(),next_attempt_at=excluded.next_attempt_at,attempts=0,first_attempt_at=null;
 return true;
end;$$;

-- Withdrawing the permission removes the saved email and cart immediately.
create function public.cart_recovery_cancel(p_browser text) returns boolean language plpgsql security definer set search_path='' as $$
begin delete from public.cart_recoveries where browser_hash=p_browser and state='waiting';return true;end;$$;

create function public.cart_recovery_claim(p_limit integer default 5) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 delete from public.cart_recoveries where created_at<now()-interval '30 days' and (lease_until is null or lease_until<now());
 if not exists(select 1 from public.cart_recovery_settings where id and enabled)then return '[]'::jsonb;end if;
 update public.cart_recoveries c set state='cancelled',lease_token=null,lease_until=null
 where c.state='waiting' and c.next_attempt_at<=now() and (c.lease_until is null or c.lease_until<now()) and (
  c.updated_at<now()-interval '24 hours'
  or exists(select 1 from public.cart_recovery_optouts x where x.email_hash=c.email_hash)
  or exists(select 1 from public.cart_recoveries s where s.email_hash=c.email_hash and s.sent_at>now()-interval '7 days')
  or exists(select 1 from public.cart_recoveries s join public.operational_email_events e on e.email_id::text=s.email_id
   where s.email_hash=c.email_hash and e.kind in ('email.bounced','email.complained','email.suppressed'))
  -- Paid, or a payment whose result is not known yet: never remind.
  or exists(select 1 from public.checkout_orders o where (o.browser_hash=c.browser_hash or lower(trim(o.billing_email))=c.email)
   and (o.payment_in_progress or (o.status='paid' and o.paid_at>=c.created_at-interval '10 minutes'))));
 -- Two browsers with the same address still receive a single message.
 update public.cart_recoveries c set state='cancelled' where c.state='waiting' and c.next_attempt_at<=now() and (c.lease_until is null or c.lease_until<now())
  and exists(select 1 from public.cart_recoveries n where n.email_hash=c.email_hash and n.state='waiting' and n.id<>c.id and (n.lease_until>now() or (n.updated_at,n.id)>(c.updated_at,c.id)));
 -- Resend deduplicates an idempotency key for 24 hours; stop well before that.
 update public.cart_recoveries set state='review',lease_token=null,lease_until=null
 where state='waiting' and attempts>=6 and (lease_until is null or lease_until<now());
 with picked as(
  select id from public.cart_recoveries where state='waiting' and next_attempt_at<=now() and (lease_until is null or lease_until<now())
  order by next_attempt_at limit least(greatest(p_limit,1),10) for update skip locked
 ),claimed as(
  update public.cart_recoveries c set lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds',attempts=c.attempts+1,first_attempt_at=coalesce(c.first_attempt_at,now())
  from picked where c.id=picked.id returning c.*
 )select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',email,'locale',locale,'lease',lease_token)),'[]') into result from claimed;
 return result;
end;$$;

create function public.cart_recovery_finish(p_id uuid,p_lease uuid,p_outcome text,p_email_id text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_outcome is null or p_outcome not in ('sent','retry','review')then return false;end if;
 update public.cart_recoveries set state=case p_outcome when 'retry' then state else p_outcome end,
  sent_at=case when p_outcome='sent' then now() else sent_at end,email_id=coalesce(p_email_id,email_id),
  next_attempt_at=now()+make_interval(mins=>least(120,(5*power(2,least(attempts,5)))::integer)),lease_token=null,lease_until=null
 where id=p_id and lease_token=p_lease and state='waiting';
 return found;
end;$$;

-- Returns cart lines only. Prices and availability are checked again by the normal cart.
create function public.cart_recovery_restore(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 update public.cart_recoveries set restored_at=coalesce(restored_at,now()) where id=p_id and state='sent' and sent_at>now()-interval '7 days' returning lines into result;
 return result;
end;$$;

create function public.cart_recovery_optout(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare target text;
begin
 select email_hash into target from public.cart_recoveries where id=p_id;
 if not found then return false;end if;
 insert into public.cart_recovery_optouts(email_hash)values(target)on conflict do nothing;
 delete from public.cart_recoveries where email_hash=target and state='waiting' and (lease_until is null or lease_until<now());
 return true;
end;$$;

create function public.admin_cart_recovery(p_actor uuid,p_days integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;since timestamptz;
begin
 if not exists(select 1 from public.admin_memberships where user_id=p_actor)then raise exception 'admin_required';end if;
 if p_days is null or p_days not in (1,7,30)then raise exception 'invalid';end if;
 since:=now()-make_interval(days=>p_days);
 select jsonb_build_object('enabled',(select enabled from public.cart_recovery_settings where id),
  'saved',count(*) filter(where c.created_at>=since),'sent',count(*) filter(where c.sent_at>=since),
  'opened',count(*) filter(where c.sent_at>=since and c.restored_at is not null),
  'recovered',count(*) filter(where c.sent_at>=since and p.total is not null),
  'recoveredCents',coalesce(sum(p.total) filter(where c.sent_at>=since),0))
 into result from public.cart_recoveries c
 left join lateral(select o.amount_total total from public.checkout_orders o where c.sent_at is not null and o.livemode and o.status='paid'
  and lower(trim(o.billing_email))=c.email and o.paid_at between c.sent_at and c.sent_at+interval '7 days' order by o.paid_at limit 1)p on true;
 return result;
end;$$;

create function public.run_cart_recovery_job() returns void language plpgsql security definer set search_path='' as $$
declare token text;issued bigint;nonce uuid;signature text;
begin
 if not exists(select 1 from public.cart_recovery_settings where id and enabled)then
  delete from public.cart_recoveries where created_at<now()-interval '30 days';return;end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='mts_checkout_expiry_token';if token is null then return;end if;
 issued:=floor(extract(epoch from now()));nonce:=gen_random_uuid();signature:=encode(extensions.hmac(issued::text||'.'||nonce::text,token,'sha256'),'hex');
 insert into public.checkout_expiry_tickets(id,issued_at)values(nonce,to_timestamp(issued));
 perform net.http_post(url:='https://www.mytripsim.com/api/internal/cart-recovery/run',headers:=jsonb_build_object('Content-Type','application/json','X-Checkout-Expiry-Signature',signature),body:=jsonb_build_object('issued',issued,'nonce',nonce),timeout_milliseconds:=60000);
end;$$;
-- Applying this migration sends nothing. Activation is a separate, explicit step.
create function public.configure_cart_recovery(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.cart_recovery_settings set enabled=coalesce(p_enabled,false) where id;
 if p_enabled then perform cron.schedule('mts-cart-recovery','*/10 * * * *','select public.run_cart_recovery_job()');end if;
 return coalesce(p_enabled,false);
end;$$;
revoke all on function public.cart_recovery_save(text,text,text,text,jsonb,text),public.cart_recovery_cancel(text),public.cart_recovery_claim(integer),public.cart_recovery_finish(uuid,uuid,text,text),public.cart_recovery_restore(uuid),public.cart_recovery_optout(uuid),public.admin_cart_recovery(uuid,integer),public.run_cart_recovery_job(),public.configure_cart_recovery(boolean) from public,anon,authenticated;
grant execute on function public.cart_recovery_save(text,text,text,text,jsonb,text),public.cart_recovery_cancel(text),public.cart_recovery_claim(integer),public.cart_recovery_finish(uuid,uuid,text,text),public.cart_recovery_restore(uuid),public.cart_recovery_optout(uuid),public.admin_cart_recovery(uuid,integer),public.run_cart_recovery_job(),public.configure_cart_recovery(boolean) to service_role;
commit;
