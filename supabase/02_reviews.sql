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
