alter table public.product_reviews
  add column if not exists photo_urls text[] not null default '{}'::text[];

comment on column public.product_reviews.photo_urls is
  'Public URLs for customer review photos stored in the ak-mala-media bucket.';
