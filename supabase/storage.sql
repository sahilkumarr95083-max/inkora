-- ==============================================================================
-- Inkora — Private Storage Buckets Setup (Supabase SQL Editor)
-- ==============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'order-files',
    'order-files',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'payment-proofs',
    'payment-proofs',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do nothing;

-- Deny direct public access; only admin via RLS or server using service_role key
create policy "Admin read order-files"
  on storage.objects for select
  using (bucket_id = 'order-files' and public.is_admin());

create policy "Admin read payment-proofs"
  on storage.objects for select
  using (bucket_id = 'payment-proofs' and public.is_admin());
