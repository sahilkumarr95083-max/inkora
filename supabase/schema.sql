# ==============================================================================
# Inkora — Supabase PostgreSQL Schema
# Run this SQL in Supabase Dashboard -> SQL Editor -> New Query
# ==============================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- 1. Roles & User Profiles (linked to auth.users)
create type public.user_role as enum ('customer', 'admin');
create type public.order_status as enum (
  'received',
  'accepted',
  'in_progress',
  'completed',
  'out_for_delivery',
  'delivered',
  'cancelled'
);
create type public.content_option as enum ('own_content', 'research_support');
create type public.payment_method as enum ('upi_qr', 'upi_link', 'cash');
create type public.payment_kind as enum ('advance', 'balance', 'full', 'refund');
create type public.payment_status as enum ('pending', 'verified', 'rejected');
create type public.pricing_type as enum ('per_page', 'fixed', 'custom_quote', 'hybrid');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.file_purpose as enum ('assignment_input', 'payment_proof', 'delivery_preview');
create type public.refund_status as enum ('none', 'requested', 'approved', 'partial', 'rejected');

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text not null,
  email text unique not null,
  mobile text,
  college_department text,
  year_semester text,
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Business Settings (single row id = 1)
create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  business_name text not null default 'Inkora',
  tagline_en text not null default 'Neat, Timely, Campus-Delivered Handwritten Academic Support',
  tagline_hi text not null default 'साफ़-सुथरा, समय पर और कैंपस में डिलीवर किया गया हस्तलिखित अकादमिक सहयोग',
  upi_id text not null default '7004536232@nyes',
  upi_merchant_name text not null default 'Inkora Academic Support',
  whatsapp_number text not null default '917004536232',
  contact_email text not null default 'hello@inkora.local',
  campus_name text not null default 'Main College Campus',
  operating_hours_en text not null default 'Mon–Sat, 9:00 AM – 8:00 PM',
  operating_hours_hi text not null default 'सोम–शनि, सुबह 9:00 – रात 8:00 बजे',
  minimum_order_amount numeric(10,2) not null default 60.00,
  cash_advance_percent integer not null default 25 check (cash_advance_percent between 10 and 100),
  upi_advance_percent integer not null default 100 check (upi_advance_percent = 100),
  materials_included_note_en text not null default 'Standard ruled/blank A4 sheets, quality pens, and neat formatting are included in the displayed price.',
  materials_included_note_hi text not null default 'मानक लाइनिंग/सादे A4 पेपर, अच्छे पेन और साफ़ फ़ॉर्मेटिंग की कीमत इसी में शामिल है।',
  cancellation_policy_en text not null default 'Cancellation requests are manually reviewed by the Inkora admin. Any refund depends on work already completed and material expenses incurred.',
  cancellation_policy_hi text not null default 'रद्दीकरण अनुरोध की समीक्षा एडमिन द्वारा मैन्युअल रूप से की जाती है। रिफ़ंड पहले से किए गए काम और सामग्री के खर्च पर निर्भर करेगा।',
  updated_at timestamptz not null default now()
);

-- 3. Pickup / Delivery Locations (Campus only — no home delivery)
create table if not exists public.pickup_locations (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_hi text not null,
  description_en text not null default '',
  description_hi text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Services & Pricing
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_en text not null,
  name_hi text not null,
  description_en text not null,
  description_hi text not null,
  pricing_type public.pricing_type not null default 'per_page',
  price_own_content_per_page numeric(10,2) not null default 15.00,
  price_research_per_page numeric(10,2) not null default 25.00,
  fixed_price numeric(10,2),
  minimum_pages integer not null default 1,
  min_order_price numeric(10,2),
  turnaround_en text not null default '2–3 days',
  turnaround_hi text not null default '2–3 दिन',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Fixed Packages
create table if not exists public.pricing_packages (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  name_en text not null,
  name_hi text not null,
  description_en text not null default '',
  description_hi text not null default '',
  included_pages integer not null default 10,
  content_option public.content_option not null default 'own_content',
  fixed_price numeric(10,2) not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Order Code Sequence (INK-YYYY-NNNNN)
create table if not exists public.order_counters (
  year integer primary key,
  last_number integer not null default 0
);

create or replace function public.next_order_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  yr integer := extract(year from now())::integer;
  num integer;
begin
  insert into public.order_counters(year, last_number)
  values (yr, 1)
  on conflict (year) do update set last_number = public.order_counters.last_number + 1
  returning last_number into num;

  return 'INK-' || yr::text || '-' || lpad(num::text, 5, '0');
end;
$$;

-- 7. Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null default public.next_order_code(),
  customer_id uuid references public.profiles(id) on delete set null,
  service_id uuid not null references public.services(id),
  package_id uuid references public.pricing_packages(id) on delete set null,
  pickup_location_id uuid references public.pickup_locations(id) on delete set null,
  content_option public.content_option not null,
  status public.order_status not null default 'received',
  customer_name text not null,
  mobile text not null,
  email text,
  subject text not null,
  title text not null,
  page_count integer,
  deadline date not null,
  additional_instructions text not null default '',
  delivery_note text not null default '',
  estimated_price numeric(10,2) not null,
  final_price numeric(10,2),
  price_override_reason text,
  is_custom_quote boolean not null default false,
  payment_method public.payment_method not null,
  required_advance numeric(10,2) not null default 0,
  amount_paid_verified numeric(10,2) not null default 0,
  balance_due numeric(10,2) not null default 0,
  policy_acknowledged boolean not null default false,
  cancellation_reason text,
  refund_status public.refund_status not null default 'none',
  refund_amount numeric(10,2) not null default 0,
  refund_note text,
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_order_code on public.orders(order_code);
create index if not exists idx_orders_mobile on public.orders(mobile);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_customer_id on public.orders(customer_id);

-- 8. Order Status History
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text not null default '',
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. Uploaded Files (metadata pointing to private storage bucket)
create table if not exists public.uploaded_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  purpose public.file_purpose not null,
  original_name text not null,
  stored_path text not null,
  mime_type text not null,
  size_bytes integer not null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 10. Payment History
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method public.payment_method not null,
  kind public.payment_kind not null,
  amount numeric(10,2) not null check (amount > 0),
  transaction_ref text,
  proof_file_id uuid references public.uploaded_files(id) on delete set null,
  status public.payment_status not null default 'pending',
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_order_id on public.payments(order_id);
create index if not exists idx_payments_status on public.payments(status);

-- 11. Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  description text not null,
  amount numeric(10,2) not null check (amount > 0),
  expense_date date not null default current_date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 12. Reviews (only verified customers on completed/delivered orders)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders(id) on delete cascade,
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  status public.review_status not null default 'pending',
  admin_note text not null default '',
  created_at timestamptz not null default now()
);

-- 13. Notifications Log (ready for future WhatsApp Business API integration)
create table if not exists public.notifications_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  channel text not null default 'whatsapp_click_to_chat',
  event_type text not null,
  recipient text not null,
  message text not null,
  status text not null default 'prepared',
  created_at timestamptz not null default now()
);

-- ==============================================================================
-- Row Level Security (RLS)
-- ==============================================================================
alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.pickup_locations enable row level security;
alter table public.services enable row level security;
alter table public.pricing_packages enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_history enable row level security;
alter table public.uploaded_files enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications_log enable row level security;
alter table public.order_counters enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Public read-only catalog & approved reviews
create policy "Public read settings" on public.business_settings for select using (true);
create policy "Admin update settings" on public.business_settings for all using (public.is_admin());

create policy "Public read active locations" on public.pickup_locations for select using (is_active = true or public.is_admin());
create policy "Admin manage locations" on public.pickup_locations for all using (public.is_admin());

create policy "Public read active services" on public.services for select using (is_active = true or public.is_admin());
create policy "Admin manage services" on public.services for all using (public.is_admin());

create policy "Public read active packages" on public.pricing_packages for select using (is_active = true or public.is_admin());
create policy "Admin manage packages" on public.pricing_packages for all using (public.is_admin());

create policy "Public read approved reviews" on public.reviews for select using (status = 'approved' or public.is_admin() or customer_id = auth.uid());
create policy "Admin manage reviews" on public.reviews for all using (public.is_admin());

-- Profiles: users read/update own profile; admin manages all
create policy "Users read own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "Users update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');
create policy "Admin manage profiles" on public.profiles for all using (public.is_admin());

-- Orders: customers read only their own; admin manages all (guest tracking goes through server API using service role)
create policy "Customers read own orders" on public.orders for select using (customer_id = auth.uid() or public.is_admin());
create policy "Admin manage orders" on public.orders for all using (public.is_admin());

create policy "Order history owner or admin" on public.order_status_history for select using (
  public.is_admin() or exists (
    select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()
  )
);
create policy "Admin manage order history" on public.order_status_history for all using (public.is_admin());

create policy "Uploaded files owner or admin" on public.uploaded_files for select using (
  public.is_admin() or exists (
    select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()
  )
);
create policy "Admin manage uploaded files" on public.uploaded_files for all using (public.is_admin());

create policy "Payments owner or admin" on public.payments for select using (
  public.is_admin() or exists (
    select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()
  )
);
create policy "Admin manage payments" on public.payments for all using (public.is_admin());

create policy "Admin manage expenses" on public.expenses for all using (public.is_admin());
create policy "Admin manage notifications" on public.notifications_log for all using (public.is_admin());
create policy "Admin manage order counters" on public.order_counters for all using (public.is_admin());
