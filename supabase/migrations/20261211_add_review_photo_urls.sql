alter table public.product_reviews
  add column if not exists photo_urls jsonb not null default '[]'::jsonb;

update public.product_reviews
set photo_urls = jsonb_build_array(photo_url)
where photo_url is not null
  and photo_urls = '[]'::jsonb;

alter table public.product_reviews
  add constraint product_reviews_photo_urls_array_check
  check (jsonb_typeof(photo_urls) = 'array' and jsonb_array_length(photo_urls) <= 5);
