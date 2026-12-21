# Inkora — Campus Handwritten Academic Support

A modern, bilingual (English + Hindi), mobile-responsive full-stack web application built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, real **SQLite persistence** (built into Node.js 26 — zero paid services required to run locally!), and ready-to-use **Supabase PostgreSQL + Storage** migration files for free cloud deployment on **Vercel**.

---

## 1. Quick Start on Your Laptop (₹0 Cost)

1. Open **PowerShell** inside this `inkora` folder.
2. Start the website:
   ```powershell
   npm run dev
   ```
3. Open your browser at:
   - Homepage: `http://localhost:3000`
   - Order Page: `http://localhost:3000/order`
   - Track Order: `http://localhost:3000/track`
   - Customer Account: `http://localhost:3000/account`
   - Policy Page: `http://localhost:3000/policy`
   - Admin Login: `http://localhost:3000/admin/login`

### First-Time Admin Setup
- Visit `http://localhost:3000/admin/login`.
- The first time you open it (when no admin account exists), you will see **Create First Admin Account**.
- Enter your admin name, email, and a strong password (minimum 8 characters).
- Once created, that setup screen **permanently locks itself** for security.
- Inside the Admin Dashboard → **Pricing & Campus** tab, set your real **UPI ID**, **WhatsApp number** (with country code, e.g., `919876543210`), **campus name**, and prices!

---

## 2. How to Deploy Online for Free (Supabase + Vercel)

Your initial budget is ₹200, and both **Supabase Free Tier** and **Vercel Hobby Free Tier** cost ₹0.

### Step A — Create Free Supabase Project
1. Go to https://supabase.com and sign up (free).
2. Click **New Project** (choose **Mumbai / South Asia** region for fast Indian loading).
3. Once ready, go to **SQL Editor** → **New Query**, copy-paste and run these files in order:
   1. `supabase/schema.sql` (creates all tables, `INK-YYYY-NNNNN` order ID generator, and Row Level Security policies)
   2. `supabase/storage.sql` (creates private `order-files` and `payment-proofs` buckets)
   3. `supabase/seed.sql` (adds initial campus pickup points, services, and settings)
4. Go to **Project Settings → API** and copy:
   - Project URL (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon` public key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role` secret key (`SUPABASE_SERVICE_ROLE_KEY` — **never share or put in frontend code!**)

### Step B — Deploy to Vercel
1. Upload this `inkora` folder to a **private** GitHub repository (make sure `.inkora-data` and `.env.local` are NOT uploaded — `.gitignore` already protects them).
2. Sign up at https://vercel.com (free) and click **Add New → Project** → select your GitHub repo.
3. Under **Environment Variables**, add the keys from `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET` (any long random string of 32+ characters)
   - `NEXT_PUBLIC_APP_URL` (your Vercel URL)
4. Click **Deploy**.

> **Important Note on Local vs Cloud Mode:**
> Right now, this application stores live data in `.inkora-data/inkora.sqlite` and private uploads in `.inkora-data/uploads/` so it works **100% locally with zero API keys**. For serverless hosting on Vercel (which does not keep local disk files), wire `src/lib/db.ts` to the included `src/lib/supabase.ts` client using the already-created `supabase/schema.sql` & `supabase/storage.sql` tables.

---

## 3. WhatsApp Integration Note
- Today, Inkora uses **Click-to-Chat (`wa.me`)** links with pre-filled messages containing the Order ID, status, and remaining balance — free and instant with no API fees.
- **Automatic background WhatsApp notifications are NOT enabled** unless you later connect the **WhatsApp Business Cloud API** inside `src/lib/whatsapp.ts` (`prepareWhatsAppNotification`).

---

## 4. Built-in Security Protections
- Passwords hashed with **scrypt + unique random salt** (`crypto.timingSafeEqual` verification).
- Random **DB-backed HttpOnly session cookies** (tokens hashed with SHA-256 in DB).
- Strict **role-based access control** (`admin` vs `customer`) enforced on every API route and `/admin` page.
- **Server-side pricing** — totals and minimum order amounts are always recalculated from the database on submit.
- **Never auto-verifies payment screenshots** — every uploaded proof starts as `pending` until admin manually clicks Verify/Reject.
- **Private file storage** — uploads are validated by extension, MIME type, size limit, and **magic bytes**, saved outside `public/`, and served only via authorized `/api/files/[id]`.
- **CSV formula-injection protection** on all exported reports.
- **Order tracking verification** requires both `Order ID` + registered `10-digit mobile number`.

---

## 5. Academic Support Notice
Inkora supports learning, formatting, and clean academic presentation. Students are responsible for reviewing their work and following their college or university's academic integrity rules.
