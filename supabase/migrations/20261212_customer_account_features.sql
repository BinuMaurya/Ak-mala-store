-- Customer account data for AK MALA.
-- Access is exclusively through the server using the Supabase service role.
create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text,
  city text not null default '',
  state text not null default '',
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'hi', 'mr', 'gu')),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_wishlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists customer_wishlist_user_created_idx
  on public.customer_wishlist (user_id, created_at desc);

create table if not exists public.customer_product_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists customer_product_activity_recent_idx
  on public.customer_product_activity (user_id, last_viewed_at desc);

create table if not exists public.product_review_helpful_votes (
  review_id uuid not null references public.product_reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create index if not exists product_review_helpful_votes_review_idx
  on public.product_review_helpful_votes (review_id);

alter table public.customer_profiles enable row level security;
alter table public.customer_wishlist enable row level security;
alter table public.customer_product_activity enable row level security;
alter table public.product_review_helpful_votes enable row level security;

revoke all on public.customer_profiles, public.customer_wishlist,
  public.customer_product_activity, public.product_review_helpful_votes
  from anon, authenticated;


-- Account activity and controlled deletion requests.
create table if not exists public.customer_shared_products (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  shared_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists customer_shared_products_user_shared_idx
  on public.customer_shared_products (user_id, shared_at desc);

create table if not exists public.customer_account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'completed', 'rejected')),
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (user_id, status)
);

alter table public.customer_shared_products enable row level security;
alter table public.customer_account_deletion_requests enable row level security;
revoke all on public.customer_shared_products, public.customer_account_deletion_requests
  from anon, authenticated;
