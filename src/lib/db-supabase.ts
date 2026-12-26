import crypto from "crypto";
import { getSupabaseAdminClient, getSupabaseAuthClient } from "./supabase";
import { escapeFilename, signSessionToken, verifySessionToken } from "./security";
import { computeOrderBalances, roundINR } from "./pricing";
import {
  mapExpense,
  mapFile,
  mapLocation,
  mapNotification,
  mapOrder,
  mapOrderHistoryItem,
  mapPackage,
  mapPayment,
  mapReview,
  mapService,
  mapSettings,
  mapUser,
  type DbRow,
} from "./db-mappers";
import type {
  AdminOverviewStats,
  BusinessSettings,
  ContentOption,
  ExpenseRecord,
  FilePurpose,
  Lang,
  NotificationLogRecord,
  OrderDetail,
  OrderRecord,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
  PaymentRecord,
  PickupLocation,
  PricingPackage,
  RefundStatus,
  ReviewRecord,
  ReviewStatus,
  ServiceItem,
  UploadedFileMeta,
  UserProfile,
  UserRole,
} from "./types";

const BUCKET_ORDER_FILES = "order-files";
const BUCKET_PAYMENT_PROOFS = "payment-proofs";

const DEFAULT_SETTINGS_ROW = {
  id: 1,
  business_name: "Inkora",
  tagline_en: "Neat, Timely, Campus-Delivered Handwritten Academic Support",
  tagline_hi: "साफ़-सुथरा, समय पर और कैंपस में डिलीवर किया गया हस्तलिखित अकादमिक सहयोग",
  upi_id: "7004536232@nyes",
  upi_merchant_name: "Inkora Academic Support",
  whatsapp_number: "917004536232",
  contact_email: "hello@inkora.local",
  campus_name: "Main College Campus",
  operating_hours_en: "Mon–Sat, 9:00 AM – 8:00 PM",
  operating_hours_hi: "सोम–शनि, सुबह 9:00 – रात 8:00 बजे",
  minimum_order_amount: 60,
  cash_advance_percent: 25,
  upi_advance_percent: 100,
  materials_included_note_en:
    "Standard ruled/blank A4 sheets, quality blue/black pens, and neat formatting are included in the displayed price.",
  materials_included_note_hi:
    "मानक लाइनिंग/सादे A4 पेपर, अच्छे नीले/काले पेन और साफ़ फ़ॉर्मेटिंग की कीमत इसी में शामिल है।",
  cancellation_policy_en:
    "Cancellation requests are reviewed manually by the Inkora admin. If work has not started, a full refund may be considered. Once writing or research begins, any refund depends on the portion of work completed and material expenses (paper, pens, printing) already incurred. Final refund decisions and amounts are recorded transparently against your Order ID.",
  cancellation_policy_hi:
    "रद्दीकरण अनुरोध की समीक्षा Inkora एडमिन द्वारा मैन्युअल रूप से की जाती है। यदि कार्य शुरू नहीं हुआ है, तो पूर्ण रिफ़ंड पर विचार किया जा सकता है। लेखन या रिसर्च शुरू होने के बाद, रिफ़ंड पहले से पूरे किए गए काम और सामग्री के खर्च (पेपर, पेन, प्रिंटिंग) पर निर्भर करेगा। अंतिम रिफ़ंड निर्णय और राशि आपके Order ID में पारदर्शी रूप से दर्ज की जाती है।",
};

let seedPromise: Promise<void> | null = null;
let seededDone = false;

function assertNoError(error: { message: string; code?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message}`);
  }
}

async function ensureSupabaseSeeded(): Promise<void> {
  if (seededDone) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      const sb = getSupabaseAdminClient();
      const { data: settingsRow, error: settingsErr } = await sb
        .from("business_settings")
        .select("id")
        .eq("id", 1)
        .maybeSingle();

      assertNoError(settingsErr, "Failed to query business_settings in Supabase");

      if (!settingsRow) {
        const now = new Date().toISOString();
        const { error: insertSettingsErr } = await sb
          .from("business_settings")
          .upsert({ ...DEFAULT_SETTINGS_ROW, updated_at: now }, { onConflict: "id", ignoreDuplicates: true });
        assertNoError(insertSettingsErr, "Failed to initialize business_settings");

        const { count: locCount, error: locErr } = await sb
          .from("pickup_locations")
          .select("id", { count: "exact", head: true });
        assertNoError(locErr, "Failed to count pickup_locations");

        if ((locCount ?? 0) === 0) {
          const { error: insertLocErr } = await sb.from("pickup_locations").insert([
            {
              name_en: "Main Library Gate",
              name_hi: "मुख्य लाइब्रेरी गेट",
              description_en: "Opposite reading hall entrance desk",
              description_hi: "रीडिंग हॉल प्रवेश द्वार के सामने",
              is_active: true,
              sort_order: 1,
            },
            {
              name_en: "College Canteen Corner",
              name_hi: "कॉलेज कैंटीन कॉर्नर",
              description_en: "Near tea counter seating area",
              description_hi: "चाय काउंटर बैठक क्षेत्र के पास",
              is_active: true,
              sort_order: 2,
            },
            {
              name_en: "Academic Block A Porch",
              name_hi: "एकेडमिक ब्लॉक A पोर्च",
              description_en: "Ground floor notice board area",
              description_hi: "भूतल नोटिस बोर्ड के पास",
              is_active: true,
              sort_order: 3,
            },
            {
              name_en: "Campus Main Gate",
              name_hi: "कैंपस मुख्य गेट",
              description_en: "Student help booth — campus pickup only (no home delivery)",
              description_hi: "छात्र सहायता बूथ — केवल कैंपस पिकअप (होम डिलीवरी नहीं)",
              is_active: true,
              sort_order: 4,
            },
          ]);
          assertNoError(insertLocErr, "Failed to seed pickup_locations");
        }

        const { count: svcCount, error: svcErr } = await sb
          .from("services")
          .select("id", { count: "exact", head: true });
        assertNoError(svcErr, "Failed to count services");

        if ((svcCount ?? 0) === 0) {
          const { data: insertedSvcs, error: insertSvcErr } = await sb
            .from("services")
            .insert([
              {
                slug: "handwritten-assignments",
                name_en: "Handwritten Assignments",
                name_hi: "हस्तलिखित असाइनमेंट",
                description_en:
                  "Clean, readable handwritten assignments on ruled or blank A4 sheets with proper headings, margins, and formatting. Paper and pens included.",
                description_hi:
                  "उचित शीर्षक, मार्जिन और फ़ॉर्मेटिंग के साथ लाइनिंग या सादे A4 पेज पर साफ़-सुथरे हस्तलिखित असाइनमेंट। पेपर और पेन शामिल।",
                pricing_type: "hybrid",
                price_own_content_per_page: 12,
                price_research_per_page: 22,
                fixed_price: null,
                minimum_pages: 4,
                min_order_price: 60,
                turnaround_en: "1–3 days",
                turnaround_hi: "1–3 दिन",
                is_active: true,
                sort_order: 1,
              },
              {
                slug: "practical-files",
                name_en: "Practical Files",
                name_hi: "प्रैक्टिकल फ़ाइलें",
                description_en:
                  "Organized lab & practical record writing with neat tables, observations, labeled diagrams, and clean index sheets. Materials included.",
                description_hi:
                  "साफ़ तालिकाओं, अवलोकनों, नामांकित आरेखों और इंडेक्स पेज के साथ व्यवस्थित प्रैक्टिकल रिकॉर्ड लेखन। सामग्री शामिल।",
                pricing_type: "hybrid",
                price_own_content_per_page: 15,
                price_research_per_page: 28,
                fixed_price: null,
                minimum_pages: 5,
                min_order_price: 100,
                turnaround_en: "2–4 days",
                turnaround_hi: "2–4 दिन",
                is_active: true,
                sort_order: 2,
              },
              {
                slug: "project-files",
                name_en: "Project Files",
                name_hi: "प्रोजेक्ट फ़ाइलें",
                description_en:
                  "Complete semester & minor project files with cover formatting, structured chapters, references, and custom quotation for special requirements.",
                description_hi:
                  "कवर फ़ॉर्मेटिंग, व्यवस्थित अध्यायों और संदर्भों के साथ सेमेस्टर/माइनर प्रोजेक्ट फ़ाइलें। विशेष आवश्यकताओं के लिए कस्टम कोटेशन।",
                pricing_type: "custom_quote",
                price_own_content_per_page: 18,
                price_research_per_page: 35,
                fixed_price: null,
                minimum_pages: 10,
                min_order_price: 200,
                turnaround_en: "3–7 days",
                turnaround_hi: "3–7 दिन",
                is_active: true,
                sort_order: 3,
              },
            ])
            .select("id, slug");
          assertNoError(insertSvcErr, "Failed to seed services");

          const assignmentSvc = insertedSvcs?.find(
            (s) => s.slug === "handwritten-assignments"
          );
          const practicalSvc = insertedSvcs?.find((s) => s.slug === "practical-files");
          if (assignmentSvc && practicalSvc) {
            const { error: pkgErr } = await sb.from("pricing_packages").insert([
              {
                service_id: assignmentSvc.id,
                name_en: "Quick 10-Page Assignment",
                name_hi: "त्वरित 10-पेज असाइनमेंट",
                description_en:
                  "Bring your own PDF/notes for up to 10 neatly written A4 pages.",
                description_hi:
                  "अपनी PDF/नोट्स भेजें — 10 साफ़-सुथरे हस्तलिखित A4 पेज।",
                included_pages: 10,
                content_option: "own_content",
                fixed_price: 110,
                is_active: true,
                sort_order: 1,
              },
              {
                service_id: practicalSvc.id,
                name_en: "Standard 15-Page Practical Pack",
                name_hi: "मानक 15-पेज प्रैक्टिकल पैक",
                description_en:
                  "Ideal for mid-semester lab submissions with your own observations.",
                description_hi:
                  "अपनी प्रयोग सामग्री के साथ मिड-सेमेस्टर प्रैक्टिकल जमा करने के लिए उपयुक्त।",
                included_pages: 15,
                content_option: "own_content",
                fixed_price: 210,
                is_active: true,
                sort_order: 2,
              },
              {
                service_id: assignmentSvc.id,
                name_en: "Guided 10-Page Topic Support",
                name_hi: "गाइडेड 10-पेज विषय सहयोग",
                description_en:
                  "Structured academic research, explanation & neat formatting for 10 pages.",
                description_hi:
                  "10 पेज के लिए व्यवस्थित रिसर्च, व्याख्या और साफ़ हस्तलेखन।",
                included_pages: 10,
                content_option: "research_support",
                fixed_price: 200,
                is_active: true,
                sort_order: 3,
              },
            ]);
            assertNoError(pkgErr, "Failed to seed pricing_packages");
          }
        }
      }

      // Optional env-based initial admin seed (only if no admin exists yet)
      const seedEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
      const seedPassword = process.env.ADMIN_SEED_PASSWORD;
      if (seedEmail && seedPassword && seedPassword.length >= 8) {
        const { count: adminCount } = await sb
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "admin");
        if ((adminCount ?? 0) === 0) {
          const { data: existingProfile } = await sb
            .from("profiles")
            .select("id")
            .eq("email", seedEmail)
            .maybeSingle();
          if (!existingProfile) {
            await createUser({
              role: "admin",
              fullName: process.env.ADMIN_SEED_NAME?.trim() || "Inkora Admin",
              email: seedEmail,
              mobile: "7004536232",
              password: seedPassword,
            }).catch((err) => {
              console.warn("Optional ADMIN_SEED_* initialization skipped:", err);
            });
          }
        }
      }

      seededDone = true;
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

// ==============================================================================
// Users & Sessions (Supabase Auth + public.profiles + HMAC HttpOnly cookie)
// ==============================================================================
export async function countAdminUsers(): Promise<number> {
  await ensureSupabaseSeeded();
  const { count, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  assertNoError(error, "Failed to count admin users");
  return count ?? 0;
}

export async function emailExists(email: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  assertNoError(error, "Failed to check email");
  return Boolean(data);
}

export async function createUser(params: {
  role: UserRole;
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  collegeDepartment?: string;
  yearSemester?: string;
}): Promise<UserProfile> {
  const sb = getSupabaseAdminClient();
  const normalizedEmail = params.email.trim().toLowerCase();

  const { data: authData, error: authErr } = await sb.auth.admin.createUser({
    email: normalizedEmail,
    password: params.password,
    email_confirm: true,
    user_metadata: {
      full_name: params.fullName.trim(),
      role: params.role,
    },
  });

  if (authErr || !authData.user) {
    throw new Error(authErr?.message || "Failed to create authentication user");
  }

  const now = new Date().toISOString();
  const { data: profileRow, error: profileErr } = await sb
    .from("profiles")
    .upsert(
      {
        id: authData.user.id,
        role: params.role,
        full_name: params.fullName.trim(),
        email: normalizedEmail,
        mobile: params.mobile || null,
        college_department: params.collegeDepartment?.trim() ?? "",
        year_semester: params.yearSemester?.trim() ?? "",
        preferred_lang: "en",
        updated_at: now,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (profileErr || !profileRow) {
    await sb.auth.admin.deleteUser(authData.user.id).catch(() => {});
    throw new Error(profileErr?.message || "Failed to create user profile");
  }

  return mapUser(profileRow as DbRow);
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertNoError(error, "Failed to fetch user profile");
  return data ? mapUser(data as DbRow) : null;
}

export async function verifyUserCredentials(
  email: string,
  password: string
): Promise<UserProfile | null> {
  const authClient = getSupabaseAuthClient();
  const { data, error } = await authClient.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return null;
  }

  const profile = await getUserById(data.user.id);
  if (!profile) {
    console.warn(
      `Supabase auth user ${data.user.id} signed in but has no matching row in public.profiles.`
    );
    return null;
  }
  return profile;
}

export async function updateUserProfile(
  id: string,
  data: {
    fullName: string;
    mobile: string;
    collegeDepartment: string;
    yearSemester: string;
    preferredLang: Lang;
  }
): Promise<UserProfile | null> {
  const now = new Date().toISOString();
  const { data: row, error } = await getSupabaseAdminClient()
    .from("profiles")
    .update({
      full_name: data.fullName,
      mobile: data.mobile,
      college_department: data.collegeDepartment,
      year_semester: data.yearSemester,
      preferred_lang: data.preferredLang,
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  assertNoError(error, "Failed to update profile");
  return row ? mapUser(row as DbRow) : null;
}

export async function updateUserPassword(id: string, newPassword: string): Promise<void> {
  const { error } = await getSupabaseAdminClient().auth.admin.updateUserById(id, {
    password: newPassword,
  });
  assertNoError(error, "Failed to update user password");
}

export async function listCustomers(): Promise<
  Array<UserProfile & { orderCount: number; totalSpent: number }>
> {
  const sb = getSupabaseAdminClient();
  const [{ data: users, error: usersErr }, { data: orders, error: ordErr }] =
    await Promise.all([
      sb
        .from("profiles")
        .select("*")
        .eq("role", "customer")
        .order("created_at", { ascending: false }),
      sb
        .from("orders")
        .select("customer_id, amount_paid_verified")
        .not("customer_id", "is", null),
    ]);

  assertNoError(usersErr, "Failed to list customers");
  assertNoError(ordErr, "Failed to aggregate customer orders");

  const statsMap = new Map<string, { count: number; spent: number }>();
  for (const o of orders ?? []) {
    const cid = o.customer_id ? String(o.customer_id) : "";
    if (!cid) continue;
    const prev = statsMap.get(cid) ?? { count: 0, spent: 0 };
    prev.count += 1;
    prev.spent = roundINR(prev.spent + Number(o.amount_paid_verified ?? 0));
    statsMap.set(cid, prev);
  }

  return (users ?? []).map((u) => {
    const profile = mapUser(u as DbRow);
    const agg = statsMap.get(profile.id) ?? { count: 0, spent: 0 };
    return {
      ...profile,
      orderCount: agg.count,
      totalSpent: agg.spent,
    };
  });
}

export async function createSessionForUser(userId: string, ttlDays = 7): Promise<string> {
  return signSessionToken(userId, ttlDays);
}

export async function getUserBySessionToken(token: string): Promise<UserProfile | null> {
  const verified = verifySessionToken(token);
  if (!verified) return null;
  return getUserById(verified.userId);
}

export async function deleteSession(_token: string): Promise<void> {
  // Cookie cleared by caller; stateless HMAC sessions require no DB table.
}

// ==============================================================================
// Settings, Locations, Services, Packages
// ==============================================================================
export async function getSettings(): Promise<BusinessSettings> {
  await ensureSupabaseSeeded();
  const { data, error } = await getSupabaseAdminClient()
    .from("business_settings")
    .select("*")
    .eq("id", 1)
    .single();
  assertNoError(error, "Failed to load business settings");
  return mapSettings(data as DbRow);
}

export async function updateSettings(
  data: Omit<BusinessSettings, "id" | "upiAdvancePercent" | "updatedAt">
): Promise<BusinessSettings> {
  const now = new Date().toISOString();
  const { data: row, error } = await getSupabaseAdminClient()
    .from("business_settings")
    .update({
      business_name: data.businessName,
      tagline_en: data.taglineEn,
      tagline_hi: data.taglineHi,
      upi_id: data.upiId,
      upi_merchant_name: data.upiMerchantName,
      whatsapp_number: data.whatsappNumber,
      contact_email: data.contactEmail,
      campus_name: data.campusName,
      operating_hours_en: data.operatingHoursEn,
      operating_hours_hi: data.operatingHoursHi,
      minimum_order_amount: data.minimumOrderAmount,
      cash_advance_percent: data.cashAdvancePercent,
      upi_advance_percent: 100,
      materials_included_note_en: data.materialsIncludedNoteEn,
      materials_included_note_hi: data.materialsIncludedNoteHi,
      cancellation_policy_en: data.cancellationPolicyEn,
      cancellation_policy_hi: data.cancellationPolicyHi,
      updated_at: now,
    })
    .eq("id", 1)
    .select("*")
    .single();
  assertNoError(error, "Failed to update business settings");
  return mapSettings(row as DbRow);
}

export async function listLocations(activeOnly = false): Promise<PickupLocation[]> {
  await ensureSupabaseSeeded();
  let q = getSupabaseAdminClient()
    .from("pickup_locations")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q;
  assertNoError(error, "Failed to load pickup locations");
  return (data ?? []).map((r) => mapLocation(r as DbRow));
}

export async function getLocationById(id: string): Promise<PickupLocation | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("pickup_locations")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertNoError(error, "Failed to load pickup location");
  return data ? mapLocation(data as DbRow) : null;
}

export async function createLocation(
  data: Omit<PickupLocation, "id" | "createdAt">
): Promise<PickupLocation> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("pickup_locations")
    .insert({
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    })
    .select("*")
    .single();
  assertNoError(error, "Failed to create pickup location");
  return mapLocation(row as DbRow);
}

export async function updateLocation(
  id: string,
  data: Omit<PickupLocation, "id" | "createdAt">
): Promise<PickupLocation | null> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("pickup_locations")
    .update({
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  assertNoError(error, "Failed to update pickup location");
  return row ? mapLocation(row as DbRow) : null;
}

export async function deleteLocation(id: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("pickup_locations")
    .delete()
    .eq("id", id)
    .select("id");
  assertNoError(error, "Failed to delete pickup location");
  return (data ?? []).length > 0;
}

export async function listServices(activeOnly = false): Promise<ServiceItem[]> {
  await ensureSupabaseSeeded();
  let q = getSupabaseAdminClient()
    .from("services")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q;
  assertNoError(error, "Failed to load services");
  return (data ?? []).map((r) => mapService(r as DbRow));
}

export async function getServiceById(id: string): Promise<ServiceItem | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("services")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertNoError(error, "Failed to load service");
  return data ? mapService(data as DbRow) : null;
}

export async function createService(
  data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">
): Promise<ServiceItem> {
  const now = new Date().toISOString();
  const { data: row, error } = await getSupabaseAdminClient()
    .from("services")
    .insert({
      slug: data.slug,
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      pricing_type: data.pricingType,
      price_own_content_per_page: data.priceOwnContentPerPage,
      price_research_per_page: data.priceResearchPerPage,
      fixed_price: data.fixedPrice ?? null,
      minimum_pages: data.minimumPages,
      min_order_price: data.minOrderPrice ?? null,
      turnaround_en: data.turnaroundEn,
      turnaround_hi: data.turnaroundHi,
      is_active: data.isActive,
      sort_order: data.sortOrder,
      updated_at: now,
    })
    .select("*")
    .single();
  assertNoError(error, "Failed to create service");
  return mapService(row as DbRow);
}

export async function updateService(
  id: string,
  data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">
): Promise<ServiceItem | null> {
  const now = new Date().toISOString();
  const { data: row, error } = await getSupabaseAdminClient()
    .from("services")
    .update({
      slug: data.slug,
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      pricing_type: data.pricingType,
      price_own_content_per_page: data.priceOwnContentPerPage,
      price_research_per_page: data.priceResearchPerPage,
      fixed_price: data.fixedPrice ?? null,
      minimum_pages: data.minimumPages,
      min_order_price: data.minOrderPrice ?? null,
      turnaround_en: data.turnaroundEn,
      turnaround_hi: data.turnaroundHi,
      is_active: data.isActive,
      sort_order: data.sortOrder,
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  assertNoError(error, "Failed to update service");
  return row ? mapService(row as DbRow) : null;
}

export async function deleteService(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseAdminClient();
  const { count, error: countErr } = await sb
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("service_id", id);
  assertNoError(countErr, "Failed to check service usage");

  if ((count ?? 0) > 0) {
    return {
      ok: false,
      error: "Cannot delete a service that has existing orders. Disable it instead.",
    };
  }

  const { data, error } = await sb
    .from("services")
    .delete()
    .eq("id", id)
    .select("id");
  assertNoError(error, "Failed to delete service");
  return { ok: (data ?? []).length > 0 };
}

export async function listPackages(activeOnly = false): Promise<PricingPackage[]> {
  await ensureSupabaseSeeded();
  let q = getSupabaseAdminClient()
    .from("pricing_packages")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q;
  assertNoError(error, "Failed to load pricing packages");
  return (data ?? []).map((r) => mapPackage(r as DbRow));
}

export async function getPackageById(id: string): Promise<PricingPackage | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("pricing_packages")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  assertNoError(error, "Failed to load pricing package");
  return data ? mapPackage(data as DbRow) : null;
}

export async function createPackage(
  data: Omit<PricingPackage, "id" | "createdAt">
): Promise<PricingPackage> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("pricing_packages")
    .insert({
      service_id: data.serviceId,
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      included_pages: data.includedPages,
      content_option: data.contentOption,
      fixed_price: data.fixedPrice,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    })
    .select("*")
    .single();
  assertNoError(error, "Failed to create pricing package");
  return mapPackage(row as DbRow);
}

export async function updatePackage(
  id: string,
  data: Omit<PricingPackage, "id" | "createdAt">
): Promise<PricingPackage | null> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("pricing_packages")
    .update({
      service_id: data.serviceId,
      name_en: data.nameEn,
      name_hi: data.nameHi,
      description_en: data.descriptionEn,
      description_hi: data.descriptionHi,
      included_pages: data.includedPages,
      content_option: data.contentOption,
      fixed_price: data.fixedPrice,
      is_active: data.isActive,
      sort_order: data.sortOrder,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  assertNoError(error, "Failed to update pricing package");
  return row ? mapPackage(row as DbRow) : null;
}

export async function deletePackage(id: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("pricing_packages")
    .delete()
    .eq("id", id)
    .select("id");
  assertNoError(error, "Failed to delete pricing package");
  return (data ?? []).length > 0;
}

// ==============================================================================
// Private Storage (Supabase Storage buckets: order-files & payment-proofs)
// ==============================================================================
function getBucketForPurpose(purpose: FilePurpose): string {
  return purpose === "payment_proof" ? BUCKET_PAYMENT_PROOFS : BUCKET_ORDER_FILES;
}

function parseStoredObjectLocation(
  storedPath: string,
  fallbackPurpose?: FilePurpose
): { bucket: string; objectPath: string } {
  if (storedPath.startsWith(`${BUCKET_ORDER_FILES}/`)) {
    return {
      bucket: BUCKET_ORDER_FILES,
      objectPath: storedPath.slice(BUCKET_ORDER_FILES.length + 1),
    };
  }
  if (storedPath.startsWith(`${BUCKET_PAYMENT_PROOFS}/`)) {
    return {
      bucket: BUCKET_PAYMENT_PROOFS,
      objectPath: storedPath.slice(BUCKET_PAYMENT_PROOFS.length + 1),
    };
  }
  return {
    bucket: fallbackPurpose ? getBucketForPurpose(fallbackPurpose) : BUCKET_ORDER_FILES,
    objectPath: storedPath,
  };
}

async function ensurePrivateBucket(bucket: string): Promise<void> {
  const sb = getSupabaseAdminClient();
  const isProof = bucket === BUCKET_PAYMENT_PROOFS;
  const { error } = await sb.storage.createBucket(bucket, {
    public: false,
    fileSizeLimit: isProof ? 5242880 : 10485760,
    allowedMimeTypes: isProof
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  });
  if (error && !/already exists/i.test(error.message)) {
    throw new Error(`Failed to initialize storage bucket "${bucket}": ${error.message}`);
  }
}

export async function saveUploadedFile(
  buffer: Buffer,
  ext: string,
  mimeType: string,
  purpose: FilePurpose
): Promise<string> {
  const sb = getSupabaseAdminClient();
  const bucket = getBucketForPurpose(purpose);
  const datePrefix = new Date().toISOString().slice(0, 10);
  const objectPath = `${datePrefix}/${crypto.randomUUID()}${ext}`;

  let { error } = await sb.storage.from(bucket).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: false,
  });

  if (error && /not found/i.test(error.message)) {
    await ensurePrivateBucket(bucket);
    const retry = await sb.storage.from(bucket).upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
    });
    error = retry.error;
  }

  if (error) {
    throw new Error(`Failed to upload file to Supabase Storage (${bucket}): ${error.message}`);
  }

  return `${bucket}/${objectPath}`;
}

export async function readUploadedFile(
  storedPath: string,
  purpose?: FilePurpose
): Promise<Buffer | null> {
  const sb = getSupabaseAdminClient();
  const { bucket, objectPath } = parseStoredObjectLocation(storedPath, purpose);
  const { data, error } = await sb.storage.from(bucket).download(objectPath);
  if (error || !data) {
    return null;
  }
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteUploadedFiles(storedPaths: string[]): Promise<void> {
  if (storedPaths.length === 0) return;
  const sb = getSupabaseAdminClient();
  const byBucket = new Map<string, string[]>();

  for (const sp of storedPaths) {
    const { bucket, objectPath } = parseStoredObjectLocation(sp);
    const list = byBucket.get(bucket) ?? [];
    list.push(objectPath);
    byBucket.set(bucket, list);
  }

  for (const [bucket, paths] of byBucket.entries()) {
    await sb.storage.from(bucket).remove(paths).catch(() => {});
  }
}

// ==============================================================================
// Orders
// ==============================================================================
const ORDER_SELECT_WITH_RELATIONS = `
  *,
  services(name_en, name_hi),
  pricing_packages(name_en, name_hi),
  pickup_locations(name_en, name_hi)
`;

export async function createOrderRecord(params: {
  customerId: string | null;
  serviceId: string;
  packageId: string | null;
  pickupLocationId: string;
  contentOption: ContentOption;
  customerName: string;
  mobile: string;
  email: string | null;
  subject: string;
  title: string;
  pageCount: number | null;
  deadline: string;
  additionalInstructions: string;
  estimatedPrice: number;
  isCustomQuote: boolean;
  paymentMethod: PaymentMethod;
  requiredAdvance: number;
  transactionRef?: string;
  policyAcknowledged: boolean;
  assignmentFiles: Array<{
    originalName: string;
    storedPath: string;
    mimeType: string;
    sizeBytes: number;
  }>;
  proofFile?: {
    originalName: string;
    storedPath: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  initialNotificationMessage: string;
}): Promise<OrderDetail> {
  const sb = getSupabaseAdminClient();
  const now = new Date().toISOString();

  // order_code is atomically generated via Postgres default public.next_order_code()
  const { data: orderRow, error: orderErr } = await sb
    .from("orders")
    .insert({
      customer_id: params.customerId,
      service_id: params.serviceId,
      package_id: params.packageId,
      pickup_location_id: params.pickupLocationId,
      content_option: params.contentOption,
      status: "received",
      customer_name: params.customerName,
      mobile: params.mobile,
      email: params.email,
      subject: params.subject,
      title: params.title,
      page_count: params.pageCount,
      deadline: params.deadline,
      additional_instructions: params.additionalInstructions,
      delivery_note: "",
      estimated_price: params.estimatedPrice,
      final_price: null,
      is_custom_quote: params.isCustomQuote,
      payment_method: params.paymentMethod,
      required_advance: params.requiredAdvance,
      amount_paid_verified: 0,
      balance_due: params.estimatedPrice,
      policy_acknowledged: params.policyAcknowledged,
      refund_status: "none",
      refund_amount: 0,
      admin_notes: "",
      created_at: now,
      updated_at: now,
    })
    .select("id, order_code")
    .single();

  if (orderErr || !orderRow) {
    throw new Error(`Failed to create order: ${orderErr?.message || "unknown error"}`);
  }

  const orderId = String(orderRow.id);
  const orderCode = String(orderRow.order_code);

  try {
    const { error: histErr } = await sb.from("order_status_history").insert({
      order_id: orderId,
      status: "received",
      note: "Order received and awaiting admin review.",
      changed_by: params.customerId,
      created_at: now,
    });
    assertNoError(histErr, "Failed to insert initial order status history");

    if (params.assignmentFiles.length > 0) {
      const { error: filesErr } = await sb.from("uploaded_files").insert(
        params.assignmentFiles.map((f) => ({
          order_id: orderId,
          purpose: "assignment_input",
          original_name: escapeFilename(f.originalName),
          stored_path: f.storedPath,
          mime_type: f.mimeType,
          size_bytes: f.sizeBytes,
          uploaded_by: params.customerId,
          created_at: now,
        }))
      );
      assertNoError(filesErr, "Failed to save uploaded assignment files metadata");
    }

    let proofFileId: string | null = null;
    if (params.proofFile) {
      const { data: proofRow, error: proofErr } = await sb
        .from("uploaded_files")
        .insert({
          order_id: orderId,
          purpose: "payment_proof",
          original_name: escapeFilename(params.proofFile.originalName),
          stored_path: params.proofFile.storedPath,
          mime_type: params.proofFile.mimeType,
          size_bytes: params.proofFile.sizeBytes,
          uploaded_by: params.customerId,
          created_at: now,
        })
        .select("id")
        .single();
      assertNoError(proofErr, "Failed to save payment proof metadata");
      proofFileId = proofRow ? String(proofRow.id) : null;
    }

    if (
      (proofFileId || (params.transactionRef && params.transactionRef.trim().length > 0)) &&
      params.requiredAdvance > 0
    ) {
      const { error: payErr } = await sb.from("payments").insert({
        order_id: orderId,
        method: params.paymentMethod,
        kind: params.paymentMethod === "cash" ? "advance" : "full",
        amount: params.requiredAdvance,
        transaction_ref: params.transactionRef?.trim() || null,
        proof_file_id: proofFileId,
        status: "pending",
        note: "Submitted during order placement — awaiting manual admin verification.",
        created_at: now,
      });
      assertNoError(payErr, "Failed to insert initial payment submission");
    }

    const finalNotifMsg = params.initialNotificationMessage.replace(
      "Order ID: PENDING",
      `Order ID: ${orderCode}`
    );
    const { error: notifErr } = await sb.from("notifications_log").insert({
      order_id: orderId,
      channel: "whatsapp_click_to_chat",
      event_type: "order_received",
      recipient: params.mobile,
      message: finalNotifMsg,
      status: "prepared",
      created_at: now,
    });
    assertNoError(notifErr, "Failed to log notification");
  } catch (err) {
    // Cascade delete cleans up partial child records
    await sb.from("orders").delete().eq("id", orderId);
    throw err;
  }

  const detail = await getOrderDetailById(orderId);
  if (!detail) {
    throw new Error("Order was created but could not be loaded.");
  }
  return detail;
}

export async function getOrderDetailById(orderId: string): Promise<OrderDetail | null> {
  const sb = getSupabaseAdminClient();
  const { data: row, error } = await sb
    .from("orders")
    .select(ORDER_SELECT_WITH_RELATIONS)
    .eq("id", orderId)
    .maybeSingle();

  assertNoError(error, "Failed to fetch order");
  if (!row) return null;

  const base = mapOrder(row as DbRow);

  const [
    { data: historyRows, error: histErr },
    { data: fileRows, error: fileErr },
    { data: paymentRows, error: payErr },
    { data: reviewRow, error: revErr },
  ] = await Promise.all([
    sb
      .from("order_status_history")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true }),
    sb
      .from("uploaded_files")
      .select("id, order_id, purpose, original_name, mime_type, size_bytes, uploaded_by, created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: true }),
    sb
      .from("payments")
      .select("*, uploaded_files(original_name)")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false }),
    sb.from("reviews").select("*").eq("order_id", orderId).maybeSingle(),
  ]);

  assertNoError(histErr, "Failed to load order history");
  assertNoError(fileErr, "Failed to load order files");
  assertNoError(payErr, "Failed to load order payments");
  assertNoError(revErr, "Failed to load order review");

  return {
    ...base,
    history: (historyRows ?? []).map((h) => mapOrderHistoryItem(h as DbRow)),
    files: (fileRows ?? []).map((f) => ({
      id: String(f.id),
      orderId: String(f.order_id),
      purpose: f.purpose as FilePurpose,
      originalName: String(f.original_name),
      mimeType: String(f.mime_type),
      sizeBytes: Number(f.size_bytes),
      uploadedBy: f.uploaded_by ? String(f.uploaded_by) : null,
      createdAt: String(f.created_at),
    })),
    payments: (paymentRows ?? []).map((p) => mapPayment(p as DbRow)),
    review: reviewRow ? mapReview(reviewRow as DbRow) : null,
  };
}

export async function getOrderDetailByCodeAndMobile(
  orderCode: string,
  mobile: string
): Promise<OrderDetail | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("orders")
    .select("id")
    .eq("order_code", orderCode.toUpperCase())
    .eq("mobile", mobile)
    .maybeSingle();
  assertNoError(error, "Failed to track order");
  if (!data) return null;
  return getOrderDetailById(String(data.id));
}

export async function getOrderDetailByCodeAndCustomer(
  orderCode: string,
  customerId: string
): Promise<OrderDetail | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("orders")
    .select("id")
    .eq("order_code", orderCode.toUpperCase())
    .eq("customer_id", customerId)
    .maybeSingle();
  assertNoError(error, "Failed to lookup customer order");
  if (!data) return null;
  return getOrderDetailById(String(data.id));
}

export async function listOrdersForCustomer(customerId: string): Promise<OrderRecord[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("orders")
    .select(ORDER_SELECT_WITH_RELATIONS)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  assertNoError(error, "Failed to list customer orders");
  return (data ?? []).map((r) => mapOrder(r as DbRow));
}

export async function listAllOrders(filters?: {
  status?: string;
  search?: string;
}): Promise<OrderRecord[]> {
  let q = getSupabaseAdminClient()
    .from("orders")
    .select(ORDER_SELECT_WITH_RELATIONS)
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "all") {
    q = q.eq("status", filters.status);
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const safeQ = filters.search
      .trim()
      .replace(/[,()"\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (safeQ.length > 0) {
      q = q.or(
        `order_code.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%,mobile.ilike.%${safeQ}%,subject.ilike.%${safeQ}%,title.ilike.%${safeQ}%`
      );
    }
  }

  const { data, error } = await q;
  assertNoError(error, "Failed to list orders");
  return (data ?? []).map((r) => mapOrder(r as DbRow));
}

export async function recalculateOrderPaymentTotals(orderId: string): Promise<void> {
  const sb = getSupabaseAdminClient();
  const settings = await getSettings();

  const { data: orderRow, error: ordErr } = await sb
    .from("orders")
    .select("estimated_price, final_price, payment_method")
    .eq("id", orderId)
    .maybeSingle();
  assertNoError(ordErr, "Failed to read order totals");
  if (!orderRow) return;

  const { data: paidRows, error: payErr } = await sb
    .from("payments")
    .select("amount")
    .eq("order_id", orderId)
    .eq("status", "verified")
    .neq("kind", "refund");
  assertNoError(payErr, "Failed to sum verified payments");

  const paidSum = (paidRows ?? []).reduce(
    (acc, r) => acc + Number(r.amount ?? 0),
    0
  );
  const amountPaidVerified = roundINR(paidSum);

  const { requiredAdvance, balanceDue } = computeOrderBalances({
    estimatedPrice: Number(orderRow.estimated_price),
    finalPrice: orderRow.final_price != null ? Number(orderRow.final_price) : null,
    paymentMethod: orderRow.payment_method as PaymentMethod,
    cashAdvancePercent: settings.cashAdvancePercent,
    amountPaidVerified,
  });

  const { error: updErr } = await sb
    .from("orders")
    .update({
      amount_paid_verified: amountPaidVerified,
      required_advance: requiredAdvance,
      balance_due: balanceDue,
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  assertNoError(updErr, "Failed to update calculated order balances");
}

export async function updateOrderByAdmin(
  orderId: string,
  adminId: string,
  data: {
    status?: OrderStatus;
    statusNote?: string;
    deliveryNote?: string;
    pickupLocationId?: string;
    finalPrice?: number | null;
    priceOverrideReason?: string;
    adminNotes?: string;
    refundStatus?: RefundStatus;
    refundAmount?: number;
    refundNote?: string;
  }
): Promise<OrderDetail | null> {
  const sb = getSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await sb
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  assertNoError(fetchErr, "Failed to fetch order for admin update");
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextStatus = data.status ?? (existing.status as OrderStatus);
  const nextDeliveryNote = data.deliveryNote ?? String(existing.delivery_note ?? "");
  const nextPickupId =
    data.pickupLocationId ??
    (existing.pickup_location_id ? String(existing.pickup_location_id) : null);
  const nextFinalPrice =
    data.finalPrice !== undefined
      ? data.finalPrice
      : existing.final_price != null
      ? Number(existing.final_price)
      : null;
  const nextOverrideReason =
    data.priceOverrideReason !== undefined
      ? data.priceOverrideReason
      : existing.price_override_reason
      ? String(existing.price_override_reason)
      : null;
  const nextAdminNotes = data.adminNotes ?? String(existing.admin_notes ?? "");
  const nextRefundStatus =
    data.refundStatus ?? (existing.refund_status as RefundStatus);
  const nextRefundAmount =
    data.refundAmount ?? Number(existing.refund_amount ?? 0);
  const nextRefundNote =
    data.refundNote !== undefined
      ? data.refundNote
      : existing.refund_note
      ? String(existing.refund_note)
      : null;

  const { error: updErr } = await sb
    .from("orders")
    .update({
      status: nextStatus,
      delivery_note: nextDeliveryNote,
      pickup_location_id: nextPickupId,
      final_price: nextFinalPrice,
      price_override_reason: nextOverrideReason,
      admin_notes: nextAdminNotes,
      refund_status: nextRefundStatus,
      refund_amount: nextRefundAmount,
      refund_note: nextRefundNote,
      updated_at: now,
    })
    .eq("id", orderId);
  assertNoError(updErr, "Failed to update order");

  if (data.status && (data.status !== existing.status || data.statusNote)) {
    const { error: histErr } = await sb.from("order_status_history").insert({
      order_id: orderId,
      status: data.status,
      note:
        data.statusNote?.trim() ||
        `Status updated to ${data.status.replace(/_/g, " ")}.`,
      changed_by: adminId,
      created_at: now,
    });
    assertNoError(histErr, "Failed to insert order status history");
  }

  await recalculateOrderPaymentTotals(orderId);
  return getOrderDetailById(orderId);
}

export async function requestOrderCancellation(
  orderId: string,
  reason: string
): Promise<OrderDetail | null> {
  const sb = getSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await sb
    .from("orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle();
  assertNoError(fetchErr, "Failed to fetch order for cancellation");
  if (!existing) return null;

  if (existing.status === "delivered" || existing.status === "cancelled") {
    return null;
  }

  const now = new Date().toISOString();
  const { error: updErr } = await sb
    .from("orders")
    .update({
      cancellation_reason: reason,
      refund_status: "requested",
      updated_at: now,
    })
    .eq("id", orderId);
  assertNoError(updErr, "Failed to record cancellation request");

  const { error: histErr } = await sb.from("order_status_history").insert({
    order_id: orderId,
    status: existing.status,
    note: `Customer requested cancellation: ${reason}`,
    changed_by: null,
    created_at: now,
  });
  assertNoError(histErr, "Failed to record cancellation history");

  return getOrderDetailById(orderId);
}

// ==============================================================================
// Payments
// ==============================================================================
export async function submitCustomerPaymentProof(params: {
  orderId: string;
  method: PaymentMethod;
  kind: PaymentKind;
  amount: number;
  transactionRef: string;
  proofFile?: {
    originalName: string;
    storedPath: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  uploadedBy: string | null;
}): Promise<PaymentRecord> {
  const sb = getSupabaseAdminClient();
  const now = new Date().toISOString();
  let proofFileId: string | null = null;

  if (params.proofFile) {
    const { data: fileRow, error: fileErr } = await sb
      .from("uploaded_files")
      .insert({
        order_id: params.orderId,
        purpose: "payment_proof",
        original_name: escapeFilename(params.proofFile.originalName),
        stored_path: params.proofFile.storedPath,
        mime_type: params.proofFile.mimeType,
        size_bytes: params.proofFile.sizeBytes,
        uploaded_by: params.uploadedBy,
        created_at: now,
      })
      .select("id")
      .single();
    assertNoError(fileErr, "Failed to save payment proof metadata");
    proofFileId = fileRow ? String(fileRow.id) : null;
  }

  // NEVER auto-verify customer uploaded payment screenshots
  const { data: paymentRow, error: payErr } = await sb
    .from("payments")
    .insert({
      order_id: params.orderId,
      method: params.method,
      kind: params.kind,
      amount: params.amount,
      transaction_ref: params.transactionRef.trim() || null,
      proof_file_id: proofFileId,
      status: "pending",
      note: "Submitted by customer — pending manual verification.",
      created_at: now,
    })
    .select("*, uploaded_files(original_name)")
    .single();
  assertNoError(payErr, "Failed to submit payment proof");

  return mapPayment(paymentRow as DbRow);
}

export async function listAllPayments(statusFilter?: string): Promise<PaymentRecord[]> {
  let q = getSupabaseAdminClient()
    .from("payments")
    .select("*, orders(order_code, customer_name), uploaded_files(original_name)")
    .order("created_at", { ascending: false });

  if (statusFilter && statusFilter !== "all") {
    q = q.eq("status", statusFilter);
  }
  const { data, error } = await q;
  assertNoError(error, "Failed to list payments");
  return (data ?? []).map((r) => mapPayment(r as DbRow));
}

export async function adminVerifyOrRejectPayment(
  paymentId: string,
  adminId: string,
  decision: "verified" | "rejected",
  note?: string
): Promise<PaymentRecord | null> {
  const sb = getSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await sb
    .from("payments")
    .select("order_id, note")
    .eq("id", paymentId)
    .maybeSingle();
  assertNoError(fetchErr, "Failed to fetch payment record");
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextNote = note?.trim() || String(existing.note ?? "");
  const { data: updated, error: updErr } = await sb
    .from("payments")
    .update({
      status: decision,
      verified_by: adminId,
      verified_at: now,
      note: nextNote,
    })
    .eq("id", paymentId)
    .select("*, orders(order_code, customer_name), uploaded_files(original_name)")
    .single();
  assertNoError(updErr, "Failed to update payment status");

  await recalculateOrderPaymentTotals(String(existing.order_id));
  return mapPayment(updated as DbRow);
}

export async function adminRecordCashPayment(params: {
  orderId: string;
  adminId: string;
  kind: "advance" | "balance" | "full";
  amount: number;
  note?: string;
}): Promise<PaymentRecord> {
  const sb = getSupabaseAdminClient();
  const now = new Date().toISOString();

  const { data: row, error } = await sb
    .from("payments")
    .insert({
      order_id: params.orderId,
      method: "cash",
      kind: params.kind,
      amount: roundINR(params.amount),
      transaction_ref: null,
      proof_file_id: null,
      status: "verified",
      verified_by: params.adminId,
      verified_at: now,
      note: params.note?.trim() || "Cash payment recorded manually by admin.",
      created_at: now,
    })
    .select("*, orders(order_code, customer_name), uploaded_files(original_name)")
    .single();
  assertNoError(error, "Failed to record cash payment");

  await recalculateOrderPaymentTotals(params.orderId);
  return mapPayment(row as DbRow);
}

// ==============================================================================
// Files
// ==============================================================================
export async function getUploadedFileById(
  fileId: string
): Promise<
  (UploadedFileMeta & {
    orderCode: string;
    orderMobile: string;
    orderCustomerId: string | null;
  }) | null
> {
  const { data, error } = await getSupabaseAdminClient()
    .from("uploaded_files")
    .select("*, orders(order_code, mobile, customer_id)")
    .eq("id", fileId)
    .maybeSingle();
  assertNoError(error, "Failed to fetch uploaded file metadata");
  if (!data) return null;

  const ord = (
    Array.isArray(data.orders) ? data.orders[0] : data.orders
  ) as DbRow | null;
  if (!ord) return null;

  return {
    ...mapFile(data as DbRow),
    orderCode: String(ord.order_code),
    orderMobile: String(ord.mobile),
    orderCustomerId: ord.customer_id ? String(ord.customer_id) : null,
  };
}

// ==============================================================================
// Expenses & Reports
// ==============================================================================
export async function listExpenses(): Promise<ExpenseRecord[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("expenses")
    .select("*")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });
  assertNoError(error, "Failed to list expenses");
  return (data ?? []).map((r) => mapExpense(r as DbRow));
}

export async function createExpense(data: {
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdBy: string;
}): Promise<ExpenseRecord> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("expenses")
    .insert({
      category: data.category,
      description: data.description,
      amount: roundINR(data.amount),
      expense_date: data.expenseDate,
      created_by: data.createdBy,
    })
    .select("*")
    .single();
  assertNoError(error, "Failed to create expense");
  return mapExpense(row as DbRow);
}

export async function deleteExpense(id: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("expenses")
    .delete()
    .eq("id", id)
    .select("id");
  assertNoError(error, "Failed to delete expense");
  return (data ?? []).length > 0;
}

// ==============================================================================
// Reviews
// ==============================================================================
export async function listApprovedReviews(): Promise<ReviewRecord[]> {
  await ensureSupabaseSeeded();
  const { data, error } = await getSupabaseAdminClient()
    .from("reviews")
    .select("*, orders(order_code, services(name_en, name_hi))")
    .eq("status", "approved")
    .order("created_at", { ascending: false });
  assertNoError(error, "Failed to list approved reviews");
  return (data ?? []).map((r) => mapReview(r as DbRow));
}

export async function listAllReviews(): Promise<ReviewRecord[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("reviews")
    .select("*, orders(order_code, services(name_en, name_hi))")
    .order("created_at", { ascending: false });
  assertNoError(error, "Failed to list reviews");
  return (data ?? []).map((r) => mapReview(r as DbRow));
}

export async function createReview(params: {
  orderId: string;
  customerId: string | null;
  customerName: string;
  rating: number;
  comment: string;
}): Promise<ReviewRecord> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("reviews")
    .insert({
      order_id: params.orderId,
      customer_id: params.customerId,
      customer_name: params.customerName,
      rating: params.rating,
      comment: params.comment,
      status: "pending",
      admin_note: "",
    })
    .select("*")
    .single();
  assertNoError(error, "Failed to submit review");
  return mapReview(row as DbRow);
}

export async function updateReviewStatus(
  id: string,
  status: ReviewStatus,
  adminNote = ""
): Promise<ReviewRecord | null> {
  const { data: row, error } = await getSupabaseAdminClient()
    .from("reviews")
    .update({ status, admin_note: adminNote })
    .eq("id", id)
    .select("*, orders(order_code, services(name_en, name_hi))")
    .maybeSingle();
  assertNoError(error, "Failed to update review status");
  return row ? mapReview(row as DbRow) : null;
}

export async function deleteReview(id: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("reviews")
    .delete()
    .eq("id", id)
    .select("id");
  assertNoError(error, "Failed to delete review");
  return (data ?? []).length > 0;
}

// ==============================================================================
// Notifications Log
// ==============================================================================
export async function logNotification(params: {
  orderId: string;
  channel?: string;
  eventType: string;
  recipient: string;
  message: string;
  status?: string;
}): Promise<void> {
  const { error } = await getSupabaseAdminClient().from("notifications_log").insert({
    order_id: params.orderId,
    channel: params.channel ?? "whatsapp_click_to_chat",
    event_type: params.eventType,
    recipient: params.recipient,
    message: params.message,
    status: params.status ?? "prepared",
  });
  assertNoError(error, "Failed to log notification");
}

export async function listNotifications(limit = 50): Promise<NotificationLogRecord[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("notifications_log")
    .select("*, orders(order_code)")
    .order("created_at", { ascending: false })
    .limit(limit);
  assertNoError(error, "Failed to list notifications");
  return (data ?? []).map((r) => mapNotification(r as DbRow));
}

// ==============================================================================
// Admin Overview Stats
// ==============================================================================
export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const sb = getSupabaseAdminClient();

  const [
    { data: orders, error: ordErr },
    { data: payments, error: payErr },
    { data: expenses, error: expErr },
    { count: totalCustomers, error: custErr },
    { count: pendingReviewsCount, error: revErr },
  ] = await Promise.all([
    sb.from("orders").select("status, balance_due, refund_amount, created_at"),
    sb.from("payments").select("amount, status, kind, created_at"),
    sb.from("expenses").select("amount, category, expense_date"),
    sb
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
    sb
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  assertNoError(ordErr, "Failed to aggregate orders");
  assertNoError(payErr, "Failed to aggregate payments");
  assertNoError(expErr, "Failed to aggregate expenses");
  assertNoError(custErr, "Failed to count customers");
  assertNoError(revErr, "Failed to count pending reviews");

  let pendingOrders = 0;
  let inProgressOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;
  let pendingPaymentsAmount = 0;
  let pendingPaymentsCount = 0;
  let totalRefunds = 0;

  const monthlyMap = new Map<
    string,
    { month: string; revenue: number; expenses: number; orders: number }
  >();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthlyMap.set(key, { month: key, revenue: 0, expenses: 0, orders: 0 });
  }

  for (const o of orders ?? []) {
    const status = String(o.status);
    if (status === "received" || status === "accepted") pendingOrders += 1;
    else if (status === "in_progress") inProgressOrders += 1;
    else if (
      status === "completed" ||
      status === "out_for_delivery" ||
      status === "delivered"
    ) {
      completedOrders += 1;
    } else if (status === "cancelled") {
      cancelledOrders += 1;
    }

    const bal = Number(o.balance_due ?? 0);
    if (status !== "cancelled") {
      pendingPaymentsAmount += bal;
      if (bal > 0) pendingPaymentsCount += 1;
    }
    totalRefunds += Number(o.refund_amount ?? 0);

    const monthKey = String(o.created_at ?? "").slice(0, 7);
    const mEntry = monthlyMap.get(monthKey);
    if (mEntry) mEntry.orders += 1;
  }

  let totalRevenue = 0;
  let pendingProofsCount = 0;
  for (const p of payments ?? []) {
    if (p.status === "pending") pendingProofsCount += 1;
    if (p.status === "verified" && p.kind !== "refund") {
      const amt = Number(p.amount ?? 0);
      totalRevenue += amt;
      const monthKey = String(p.created_at ?? "").slice(0, 7);
      const mEntry = monthlyMap.get(monthKey);
      if (mEntry) mEntry.revenue = roundINR(mEntry.revenue + amt);
    }
  }

  let totalExpenses = 0;
  const catTotals = new Map<string, number>();
  for (const ex of expenses ?? []) {
    const amt = Number(ex.amount ?? 0);
    totalExpenses += amt;
    const cat = String(ex.category ?? "Other");
    catTotals.set(cat, roundINR((catTotals.get(cat) ?? 0) + amt));

    const monthKey = String(ex.expense_date ?? "").slice(0, 7);
    const mEntry = monthlyMap.get(monthKey);
    if (mEntry) mEntry.expenses = roundINR(mEntry.expenses + amt);
  }

  totalRevenue = roundINR(totalRevenue);
  totalExpenses = roundINR(totalExpenses);
  totalRefunds = roundINR(totalRefunds);
  pendingPaymentsAmount = roundINR(pendingPaymentsAmount);
  const netProfit = roundINR(totalRevenue - totalExpenses - totalRefunds);

  const expenseByCategory = Array.from(catTotals.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  return {
    totalOrders: (orders ?? []).length,
    pendingOrders,
    inProgressOrders,
    completedOrders,
    cancelledOrders,
    totalRevenue,
    pendingPaymentsAmount,
    pendingPaymentsCount,
    pendingProofsCount,
    totalExpenses,
    totalRefunds,
    netProfit,
    totalCustomers: totalCustomers ?? 0,
    pendingReviewsCount: pendingReviewsCount ?? 0,
    monthlyStats: Array.from(monthlyMap.values()),
    expenseByCategory,
  };
}
