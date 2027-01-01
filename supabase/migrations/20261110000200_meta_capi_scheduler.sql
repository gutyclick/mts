begin;
create function public.run_meta_capi_job() returns void language plpgsql security definer set search_path='' as $$
declare token text;issued bigint;nonce uuid;signature text;
begin
 select decrypted_secret into token from vault.decrypted_secrets where name='mts_checkout_expiry_token';if token is null then return;end if;
 issued:=floor(extract(epoch from now()));nonce:=gen_random_uuid();signature:=encode(extensions.hmac(issued::text||'.'||nonce::text,token,'sha256'),'hex');
 insert into public.checkout_expiry_tickets(id,issued_at)values(nonce,to_timestamp(issued));
 perform net.http_post(url:='https://www.mytripsim.com/api/internal/meta/run',headers:=jsonb_build_object('Content-Type','application/json','X-Checkout-Expiry-Signature',signature),body:=jsonb_build_object('issued',issued,'nonce',nonce),timeout_milliseconds:=60000);
end;$$;
revoke all on function public.run_meta_capi_job() from public,anon,authenticated;
grant execute on function public.run_meta_capi_job() to service_role;
select cron.schedule('mts-meta-capi','*/5 * * * *','select public.run_meta_capi_job()');
commit;
