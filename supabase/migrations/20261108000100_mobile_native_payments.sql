begin;
-- Separate native bindings preserve the web Checkout Session contract.
create table public.mobile_checkout_payments (
  order_id uuid primary key references public.checkout_orders(id),
  user_id uuid not null references auth.users(id),
  intent_id text not null unique check(intent_id ~ '^pi_[A-Za-z0-9]+$'),
  amount integer not null check(amount between 1 and 99999999),
  currency text not null check(currency='usd'),
  livemode boolean not null,
  created_at timestamptz not null default now()
);
alter table public.mobile_checkout_payments enable row level security;
revoke all on public.mobile_checkout_payments from public,anon,authenticated;
grant all on public.mobile_checkout_payments to service_role;

create function public.bind_mobile_payment(p_order uuid,p_user uuid,p_intent text,p_amount integer,p_currency text,p_live boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare o public.checkout_orders;b public.mobile_checkout_payments; total bigint;
begin
  select * into o from public.checkout_orders where id=p_order for update;
  if not found or o.user_id is distinct from p_user or p_user is null or o.livemode is distinct from p_live
    or o.stripe_session_id is not null or o.payment_total is distinct from p_amount
    or o.payment_currency is distinct from 'USD' or p_currency is distinct from 'usd'
    or p_intent is null or p_intent !~ '^pi_[A-Za-z0-9]+$' then raise exception 'payment_mismatch'; end if;
  select * into b from public.mobile_checkout_payments where order_id=p_order;
  if found then
    if b.intent_id is distinct from p_intent or b.user_id is distinct from p_user or b.amount is distinct from p_amount
      or b.currency is distinct from p_currency or b.livemode is distinct from p_live then raise exception 'payment_mismatch';end if;
    return true;
  end if;
  if o.status<>'pending' or o.stripe_payment_intent is not null then raise exception 'payment_mismatch';end if;
  select sum(payment_unit_amount::bigint*quantity) into total from public.checkout_order_items where order_id=p_order;
  if total is distinct from p_amount::bigint then raise exception 'payment_mismatch'; end if;
  insert into public.mobile_checkout_payments(order_id,user_id,intent_id,amount,currency,livemode)
    values(p_order,p_user,p_intent,p_amount,p_currency,p_live);
  update public.checkout_orders set stripe_payment_intent=p_intent,expires_at=now()+interval '1 hour' where id=p_order;
  return true;
end;$$;

create function public.record_mobile_payment(p_order uuid,p_intent text,p_event text,p_status text,p_amount integer,p_currency text,p_live boolean,p_processing boolean)
returns text language plpgsql security definer set search_path='' as $$
declare o public.checkout_orders;b public.mobile_checkout_payments; event_order uuid;
begin
  select * into o from public.checkout_orders where id=p_order for update;
  select * into b from public.mobile_checkout_payments where order_id=p_order;
  if o.id is null or b.order_id is null or b.user_id is distinct from o.user_id
    or b.intent_id is distinct from p_intent or o.stripe_payment_intent is distinct from p_intent
    or b.amount is distinct from p_amount or o.payment_total is distinct from p_amount
    or b.currency is distinct from p_currency or b.livemode is distinct from p_live or o.livemode is distinct from p_live
    or p_status is null or p_status not in ('pending','paid','failed') or p_processing is null
    or p_event is null or length(p_event) not between 1 and 240 then raise exception 'payment_mismatch';end if;
  select order_id into event_order from public.checkout_stripe_events where id=p_event;
  if found then
    if event_order<>p_order then raise exception 'payment_mismatch';end if;
    return o.status;
  end if;
  insert into public.checkout_stripe_events(id,order_id,event_type)values(p_event,p_order,'mobile.payment.'||p_status);
  if o.status<>'paid' then
    update public.checkout_orders set status=p_status,
      payment_in_progress=(p_status='pending' and p_processing),
      paid_at=case when p_status='paid' then now() else paid_at end
      where id=p_order;
  end if;
  select status into p_status from public.checkout_orders where id=p_order;
  return p_status;
end;$$;
revoke all on function public.bind_mobile_payment(uuid,uuid,text,integer,text,boolean),public.record_mobile_payment(uuid,text,text,text,integer,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.bind_mobile_payment(uuid,uuid,text,integer,text,boolean),public.record_mobile_payment(uuid,text,text,text,integer,text,boolean,boolean) to service_role;
commit;
