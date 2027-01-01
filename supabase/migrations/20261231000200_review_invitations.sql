begin;
create table public.review_settings(id boolean primary key default true check(id),enabled boolean not null default false,enabled_at timestamptz);
insert into public.review_settings(id)values(true);
create table public.review_optouts(email_hash text primary key check(email_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default now());
create table public.review_invitations(
 order_id uuid primary key references public.checkout_orders(id) on delete cascade,
 email text not null check(length(email) between 3 and 254),email_hash text not null check(email_hash ~ '^[a-f0-9]{64}$'),
 locale text not null check(locale in ('es','en')),
 -- waiting: no data use seen yet. due: used, sends three days later.
 state text not null default 'waiting' check(state in ('waiting','due','sent','skipped','review')),
 used_at timestamptz,next_attempt_at timestamptz not null default now(),
 attempts integer not null default 0 check(attempts>=0),first_attempt_at timestamptz,
 lease_token uuid,lease_until timestamptz,email_id text,sent_at timestamptz,created_at timestamptz not null default now()
);
create index review_invitations_due_idx on public.review_invitations(next_attempt_at) where state in ('waiting','due');
create index review_invitations_email_idx on public.review_invitations(email_hash);
alter table public.review_settings enable row level security;
alter table public.review_optouts enable row level security;
alter table public.review_invitations enable row level security;
revoke all on public.review_settings,public.review_optouts,public.review_invitations from public,anon,authenticated;
grant all on public.review_settings,public.review_optouts,public.review_invitations to service_role;

-- Every customer is treated alike: no filter by refund, ticket, amount or rating.
-- One invitation per email address, and only for orders paid after activation.
create function public.review_enqueue() returns integer language plpgsql security definer set search_path='' as $$
declare total integer;
begin
 insert into public.review_invitations(order_id,email,email_hash,locale)
 select distinct on (h.hash) o.id,lower(trim(o.billing_email)),h.hash,o.locale
 from public.checkout_orders o
 cross join lateral(select encode(sha256(convert_to(lower(trim(o.billing_email)),'UTF8')),'hex') hash)h
 join public.review_settings s on s.id and s.enabled
 where o.livemode and o.status='paid' and o.billing_email is not null and o.paid_at>=s.enabled_at
  and exists(select 1 from public.esim_fulfillments f where f.order_id=o.id and f.state='sent' and not f.qa_authorized)
  and not exists(select 1 from public.review_optouts x where x.email_hash=h.hash)
  and not exists(select 1 from public.review_invitations i where i.email_hash=h.hash and i.state<>'skipped')
  and not exists(select 1 from public.review_invitations i where i.order_id=o.id)
 order by h.hash,o.paid_at,o.id on conflict do nothing;
 get diagnostics total=row_count;return total;
end;$$;

create function public.review_claim(p_limit integer default 5) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from public.review_settings where id and enabled)then return '[]'::jsonb;end if;
 update public.review_invitations i set state='skipped',lease_token=null,lease_until=null
 where i.state in ('waiting','due') and (i.lease_until is null or i.lease_until<now())
  and (exists(select 1 from public.review_optouts x where x.email_hash=i.email_hash) or (i.state='waiting' and i.created_at<now()-interval '180 days'));
 -- Resend deduplicates an idempotency key for 24 hours; stop before a retry could send twice.
 update public.review_invitations set state='review',lease_token=null,lease_until=null
 where state='due' and (attempts>=8 or first_attempt_at<now()-interval '23 hours') and (lease_until is null or lease_until<now());
 with picked as(
  select order_id from public.review_invitations where state in ('waiting','due') and next_attempt_at<=now() and (lease_until is null or lease_until<now())
  order by next_attempt_at limit least(greatest(p_limit,1),10) for update skip locked
 ),claimed as(
  update public.review_invitations i set lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds',
   attempts=case when i.state='due' then i.attempts+1 else 0 end,
   first_attempt_at=case when i.state='due' then coalesce(i.first_attempt_at,now()) end
  from picked where i.order_id=picked.order_id returning i.*
 )select coalesce(jsonb_agg(jsonb_build_object('orderId',c.order_id,'email',c.email,'locale',c.locale,'state',c.state,'lease',c.lease_token,
  'esims',(select coalesce(jsonb_agg(f.provider_esim_id),'[]') from(select provider_esim_id from public.esim_fulfillments where order_id=c.order_id and state='sent' and not qa_authorized and provider_esim_id is not null order by id limit 10)f))),'[]')
 into result from claimed c;
 return result;
end;$$;

create function public.review_finish(p_order uuid,p_lease uuid,p_outcome text,p_email_id text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_outcome is null or p_outcome not in ('unused','used','sent','retry','review')then return false;end if;
 update public.review_invitations set
  state=case p_outcome when 'used' then 'due' when 'sent' then 'sent' when 'review' then 'review' else state end,
  used_at=case when p_outcome='used' then now() else used_at end,
  sent_at=case when p_outcome='sent' then now() else sent_at end,
  email_id=coalesce(p_email_id,email_id),
  next_attempt_at=case p_outcome when 'unused' then now()+interval '12 hours' when 'used' then now()+interval '3 days'
   else now()+make_interval(mins=>least(240,(5*power(2,least(attempts,6)))::integer)) end,
  lease_token=null,lease_until=null
 where order_id=p_order and lease_token=p_lease and ((state='waiting' and p_outcome in ('unused','used','retry')) or (state='due' and p_outcome in ('sent','retry','review')));
 return found;
end;$$;

create function public.review_optout(p_order uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare target text;
begin
 select email_hash into target from public.review_invitations where order_id=p_order;
 if not found then return false;end if;
 insert into public.review_optouts(email_hash)values(target)on conflict do nothing;return true;
end;$$;

create function public.run_reviews_job() returns void language plpgsql security definer set search_path='' as $$
declare token text;issued bigint;nonce uuid;signature text;
begin
 if not exists(select 1 from public.review_settings where id and enabled)then return;end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='mts_checkout_expiry_token';if token is null then return;end if;
 issued:=floor(extract(epoch from now()));nonce:=gen_random_uuid();signature:=encode(extensions.hmac(issued::text||'.'||nonce::text,token,'sha256'),'hex');
 insert into public.checkout_expiry_tickets(id,issued_at)values(nonce,to_timestamp(issued));
 perform net.http_post(url:='https://www.mytripsim.com/api/internal/reviews/run',headers:=jsonb_build_object('Content-Type','application/json','X-Checkout-Expiry-Signature',signature),body:=jsonb_build_object('issued',issued,'nonce',nonce),timeout_milliseconds:=60000);
end;$$;
-- Applying this migration sends nothing. Activation is a separate, explicit step.
create function public.configure_review_invitations(p_enabled boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.review_settings set enabled=coalesce(p_enabled,false),enabled_at=case when p_enabled then coalesce(enabled_at,now()) else enabled_at end where id;
 if p_enabled then perform cron.schedule('mts-review-invitations','*/15 * * * *','select public.run_reviews_job()');end if;
 return coalesce(p_enabled,false);
end;$$;
revoke all on function public.review_enqueue(),public.review_claim(integer),public.review_finish(uuid,uuid,text,text),public.review_optout(uuid),public.run_reviews_job(),public.configure_review_invitations(boolean) from public,anon,authenticated;
grant execute on function public.review_enqueue(),public.review_claim(integer),public.review_finish(uuid,uuid,text,text),public.review_optout(uuid),public.run_reviews_job(),public.configure_review_invitations(boolean) to service_role;
commit;
