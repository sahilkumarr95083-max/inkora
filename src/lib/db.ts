import crypto from "crypto";
import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { DATA_DIR, UPLOAD_DIR, escapeFilename, hashPassword, hashToken } from "./security";
import { computeOrderBalances, roundINR } from "./pricing";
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
  PaymentStatus,
  PickupLocation,
  PricingPackage,
  PricingType,
  RefundStatus,
  ReviewRecord,
  ReviewStatus,
  ServiceItem,
  UploadedFileMeta,
  UserProfile,
  UserRole,
} from "./types";

// Keep a single DB instance per Node process
const globalForDb = globalThis as unknown as {
  __inkoraDb?: DatabaseSync;
};

const DB_PATH = path.join(DATA_DIR, "inkora.sqlite");

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('customer', 'admin')) DEFAULT 'customer',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT,
      password_hash TEXT NOT NULL,
      college_department TEXT DEFAULT '',
      year_semester TEXT DEFAULT '',
      preferred_lang TEXT NOT NULL CHECK(preferred_lang IN ('en', 'hi')) DEFAULT 'en',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      business_name TEXT NOT NULL,
      tagline_en TEXT NOT NULL,
      tagline_hi TEXT NOT NULL,
      upi_id TEXT NOT NULL,
      upi_merchant_name TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      campus_name TEXT NOT NULL,
      operating_hours_en TEXT NOT NULL,
      operating_hours_hi TEXT NOT NULL,
      minimum_order_amount REAL NOT NULL DEFAULT 60,
      cash_advance_percent INTEGER NOT NULL DEFAULT 25,
      upi_advance_percent INTEGER NOT NULL DEFAULT 100,
      materials_included_note_en TEXT NOT NULL,
      materials_included_note_hi TEXT NOT NULL,
      cancellation_policy_en TEXT NOT NULL,
      cancellation_policy_hi TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pickup_locations (
      id TEXT PRIMARY KEY,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_hi TEXT NOT NULL,
      pricing_type TEXT NOT NULL CHECK(pricing_type IN ('per_page','fixed','custom_quote','hybrid')) DEFAULT 'hybrid',
      price_own_content_per_page REAL NOT NULL DEFAULT 12,
      price_research_per_page REAL NOT NULL DEFAULT 22,
      fixed_price REAL,
      minimum_pages INTEGER NOT NULL DEFAULT 1,
      min_order_price REAL,
      turnaround_en TEXT NOT NULL DEFAULT '1–3 days',
      turnaround_hi TEXT NOT NULL DEFAULT '1–3 दिन',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pricing_packages (
      id TEXT PRIMARY KEY,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      description_en TEXT NOT NULL DEFAULT '',
      description_hi TEXT NOT NULL DEFAULT '',
      included_pages INTEGER NOT NULL DEFAULT 10,
      content_option TEXT NOT NULL CHECK(content_option IN ('own_content','research_support')) DEFAULT 'own_content',
      fixed_price REAL NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_counters (
      year INTEGER PRIMARY KEY,
      last_number INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_code TEXT NOT NULL UNIQUE,
      customer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      service_id TEXT NOT NULL REFERENCES services(id),
      package_id TEXT REFERENCES pricing_packages(id) ON DELETE SET NULL,
      pickup_location_id TEXT REFERENCES pickup_locations(id) ON DELETE SET NULL,
      content_option TEXT NOT NULL CHECK(content_option IN ('own_content','research_support')),
      status TEXT NOT NULL CHECK(status IN ('received','accepted','in_progress','completed','out_for_delivery','delivered','cancelled')) DEFAULT 'received',
      customer_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      email TEXT,
      subject TEXT NOT NULL,
      title TEXT NOT NULL,
      page_count INTEGER,
      deadline TEXT NOT NULL,
      additional_instructions TEXT NOT NULL DEFAULT '',
      delivery_note TEXT NOT NULL DEFAULT '',
      estimated_price REAL NOT NULL,
      final_price REAL,
      price_override_reason TEXT,
      is_custom_quote INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('upi_qr','upi_link','cash')),
      required_advance REAL NOT NULL DEFAULT 0,
      amount_paid_verified REAL NOT NULL DEFAULT 0,
      balance_due REAL NOT NULL DEFAULT 0,
      policy_acknowledged INTEGER NOT NULL DEFAULT 0,
      cancellation_reason TEXT,
      refund_status TEXT NOT NULL CHECK(refund_status IN ('none','requested','approved','partial','rejected')) DEFAULT 'none',
      refund_amount REAL NOT NULL DEFAULT 0,
      refund_note TEXT,
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_code ON orders(order_code);
    CREATE INDEX IF NOT EXISTS idx_orders_mobile ON orders(mobile);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

    CREATE TABLE IF NOT EXISTS order_status_history (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_files (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK(purpose IN ('assignment_input','payment_proof','delivery_preview')),
      original_name TEXT NOT NULL,
      stored_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      method TEXT NOT NULL CHECK(method IN ('upi_qr','upi_link','cash')),
      kind TEXT NOT NULL CHECK(kind IN ('advance','balance','full','refund')),
      amount REAL NOT NULL,
      transaction_ref TEXT,
      proof_file_id TEXT REFERENCES uploaded_files(id) ON DELETE SET NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','verified','rejected')) DEFAULT 'pending',
      verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      verified_at TEXT,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
      customer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')) DEFAULT 'pending',
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications_log (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      channel TEXT NOT NULL DEFAULT 'whatsapp_click_to_chat',
      event_type TEXT NOT NULL,
      recipient TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'prepared',
      created_at TEXT NOT NULL
    );
  `);
}

function seedDefaults(db: DatabaseSync) {
  const now = new Date().toISOString();

  const existingSettings = db
    .prepare("SELECT id FROM business_settings WHERE id = 1")
    .get();
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO business_settings (
        id, business_name, tagline_en, tagline_hi, upi_id, upi_merchant_name,
        whatsapp_number, contact_email, campus_name, operating_hours_en, operating_hours_hi,
        minimum_order_amount, cash_advance_percent, upi_advance_percent,
        materials_included_note_en, materials_included_note_hi,
        cancellation_policy_en, cancellation_policy_hi, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      "Inkora",
      "Neat, Timely, Campus-Delivered Handwritten Academic Support",
      "साफ़-सुथरा, समय पर और कैंपस में डिलीवर किया गया हस्तलिखित अकादमिक सहयोग",
      "inkora@upi",
      "Inkora Academic Support",
      "919999999999",
      "hello@inkora.local",
      "Main College Campus",
      "Mon–Sat, 9:00 AM – 8:00 PM",
      "सोम–शनि, सुबह 9:00 – रात 8:00 बजे",
      60,
      25,
      100,
      "Standard ruled/blank A4 sheets, quality blue/black pens, and neat formatting are included in the displayed price.",
      "मानक लाइनिंग/सादे A4 पेपर, अच्छे नीले/काले पेन और साफ़ फ़ॉर्मेटिंग की कीमत इसी में शामिल है।",
      "Cancellation requests are reviewed manually by the Inkora admin. If work has not started, a full refund may be considered. Once writing or research begins, any refund depends on the portion of work completed and material expenses (paper, pens, printing) already incurred. Final refund decisions and amounts are recorded transparently against your Order ID.",
      "रद्दीकरण अनुरोध की समीक्षा Inkora एडमिन द्वारा मैन्युअल रूप से की जाती है। यदि कार्य शुरू नहीं हुआ है, तो पूर्ण रिफ़ंड पर विचार किया जा सकता है। लेखन या रिसर्च शुरू होने के बाद, रिफ़ंड पहले से पूरे किए गए काम और सामग्री के खर्च (पेपर, पेन, प्रिंटिंग) पर निर्भर करेगा। अंतिम रिफ़ंड निर्णय और राशि आपके Order ID में पारदर्शी रूप से दर्ज की जाती है।",
      now
    );
  }

  const locCount = db
    .prepare("SELECT COUNT(*) as c FROM pickup_locations")
    .get() as { c: number };
  if (locCount.c === 0) {
    const insertLoc = db.prepare(
      `INSERT INTO pickup_locations (id, name_en, name_hi, description_en, description_hi, is_active, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    insertLoc.run(
      crypto.randomUUID(),
      "Main Library Gate",
      "मुख्य लाइब्रेरी गेट",
      "Opposite reading hall entrance desk",
      "रीडिंग हॉल प्रवेश द्वार के सामने",
      1,
      now
    );
    insertLoc.run(
      crypto.randomUUID(),
      "College Canteen Corner",
      "कॉलेज कैंटीन कॉर्नर",
      "Near tea counter seating area",
      "चाय काउंटर बैठक क्षेत्र के पास",
      2,
      now
    );
    insertLoc.run(
      crypto.randomUUID(),
      "Academic Block A Porch",
      "एकेडमिक ब्लॉक A पोर्च",
      "Ground floor notice board area",
      "भूतल नोटिस बोर्ड के पास",
      3,
      now
    );
    insertLoc.run(
      crypto.randomUUID(),
      "Campus Main Gate",
      "कैंपस मुख्य गेट",
      "Student help booth — campus pickup only (no home delivery)",
      "छात्र सहायता बूथ — केवल कैंपस पिकअप (होम डिलीवरी नहीं)",
      4,
      now
    );
  }

  const svcCount = db
    .prepare("SELECT COUNT(*) as c FROM services")
    .get() as { c: number };
  if (svcCount.c === 0) {
    const assignmentId = crypto.randomUUID();
    const practicalId = crypto.randomUUID();
    const projectId = crypto.randomUUID();

    const insertSvc = db.prepare(
      `INSERT INTO services (
        id, slug, name_en, name_hi, description_en, description_hi,
        pricing_type, price_own_content_per_page, price_research_per_page,
        fixed_price, minimum_pages, min_order_price, turnaround_en, turnaround_hi,
        is_active, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    );

    insertSvc.run(
      assignmentId,
      "handwritten-assignments",
      "Handwritten Assignments",
      "हस्तलिखित असाइनमेंट",
      "Clean, readable handwritten assignments on ruled or blank A4 sheets with proper headings, margins, and formatting. Paper and pens included.",
      "उचित शीर्षक, मार्जिन और फ़ॉर्मेटिंग के साथ लाइनिंग या सादे A4 पेज पर साफ़-सुथरे हस्तलिखित असाइनमेंट। पेपर और पेन शामिल।",
      "hybrid",
      12,
      22,
      null,
      4,
      60,
      "1–3 days",
      "1–3 दिन",
      1,
      now,
      now
    );

    insertSvc.run(
      practicalId,
      "practical-files",
      "Practical Files",
      "प्रैक्टिकल फ़ाइलें",
      "Organized lab & practical record writing with neat tables, observations, labeled diagrams, and clean index sheets. Materials included.",
      "साफ़ तालिकाओं, अवलोकनों, नामांकित आरेखों और इंडेक्स पेज के साथ व्यवस्थित प्रैक्टिकल रिकॉर्ड लेखन। सामग्री शामिल।",
      "hybrid",
      15,
      28,
      null,
      5,
      100,
      "2–4 days",
      "2–4 दिन",
      2,
      now,
      now
    );

    insertSvc.run(
      projectId,
      "project-files",
      "Project Files",
      "प्रोजेक्ट फ़ाइलें",
      "Complete semester & minor project files with cover formatting, structured chapters, references, and custom quotation for special requirements.",
      "कवर फ़ॉर्मेटिंग, व्यवस्थित अध्यायों और संदर्भों के साथ सेमेस्टर/माइनर प्रोजेक्ट फ़ाइलें। विशेष आवश्यकताओं के लिए कस्टम कोटेशन।",
      "custom_quote",
      18,
      35,
      null,
      10,
      200,
      "3–7 days",
      "3–7 दिन",
      3,
      now,
      now
    );

    const insertPkg = db.prepare(
      `INSERT INTO pricing_packages (
        id, service_id, name_en, name_hi, description_en, description_hi,
        included_pages, content_option, fixed_price, is_active, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );

    insertPkg.run(
      crypto.randomUUID(),
      assignmentId,
      "Quick 10-Page Assignment",
      "त्वरित 10-पेज असाइनमेंट",
      "Bring your own PDF/notes for up to 10 neatly written A4 pages.",
      "अपनी PDF/नोट्स भेजें — 10 साफ़-सुथरे हस्तलिखित A4 पेज।",
      10,
      "own_content",
      110,
      1,
      now
    );

    insertPkg.run(
      crypto.randomUUID(),
      practicalId,
      "Standard 15-Page Practical Pack",
      "मानक 15-पेज प्रैक्टिकल पैक",
      "Ideal for mid-semester lab submissions with your own observations.",
      "अपनी प्रयोग सामग्री के साथ मिड-सेमेस्टर प्रैक्टिकल जमा करने के लिए उपयुक्त।",
      15,
      "own_content",
      210,
      2,
      now
    );

    insertPkg.run(
      crypto.randomUUID(),
      assignmentId,
      "Guided 10-Page Topic Support",
      "गाइडेड 10-पेज विषय सहयोग",
      "Structured academic research, explanation & neat formatting for 10 pages.",
      "10 पेज के लिए व्यवस्थित रिसर्च, व्याख्या और साफ़ हस्तलेखन।",
      10,
      "research_support",
      200,
      3,
      now
    );
  }

  // Optional env-based initial admin seed (no hardcoded weak admin password in source)
  const seedEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const seedPassword = process.env.ADMIN_SEED_PASSWORD;
  if (seedEmail && seedPassword && seedPassword.length >= 8) {
    const existingAdmin = db
      .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
      .get();
    if (!existingAdmin) {
      db.prepare(
        `INSERT INTO users (id, role, full_name, email, mobile, password_hash, created_at, updated_at)
         VALUES (?, 'admin', ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        process.env.ADMIN_SEED_NAME?.trim() || "Inkora Admin",
        seedEmail,
        "9999999999",
        hashPassword(seedPassword),
        now,
        now
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__inkoraDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    seedDefaults(db);
    globalForDb.__inkoraDb = db;
  }
  return globalForDb.__inkoraDb;
}

// ==============================================================================
// Row mappers
// ==============================================================================
type Row = Record<string, unknown>;

function mapUser(r: Row): UserProfile {
  return {
    id: String(r.id),
    role: r.role as UserRole,
    fullName: String(r.full_name),
    email: String(r.email),
    mobile: r.mobile ? String(r.mobile) : null,
    collegeDepartment: r.college_department ? String(r.college_department) : null,
    yearSemester: r.year_semester ? String(r.year_semester) : null,
    preferredLang: (r.preferred_lang === "hi" ? "hi" : "en") as Lang,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapSettings(r: Row): BusinessSettings {
  return {
    id: Number(r.id),
    businessName: String(r.business_name),
    taglineEn: String(r.tagline_en),
    taglineHi: String(r.tagline_hi),
    upiId: String(r.upi_id),
    upiMerchantName: String(r.upi_merchant_name),
    whatsappNumber: String(r.whatsapp_number),
    contactEmail: String(r.contact_email),
    campusName: String(r.campus_name),
    operatingHoursEn: String(r.operating_hours_en),
    operatingHoursHi: String(r.operating_hours_hi),
    minimumOrderAmount: Number(r.minimum_order_amount),
    cashAdvancePercent: Number(r.cash_advance_percent),
    upiAdvancePercent: Number(r.upi_advance_percent),
    materialsIncludedNoteEn: String(r.materials_included_note_en),
    materialsIncludedNoteHi: String(r.materials_included_note_hi),
    cancellationPolicyEn: String(r.cancellation_policy_en),
    cancellationPolicyHi: String(r.cancellation_policy_hi),
    updatedAt: String(r.updated_at),
  };
}

function mapLocation(r: Row): PickupLocation {
  return {
    id: String(r.id),
    nameEn: String(r.name_en),
    nameHi: String(r.name_hi),
    descriptionEn: String(r.description_en ?? ""),
    descriptionHi: String(r.description_hi ?? ""),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
  };
}

function mapService(r: Row): ServiceItem {
  return {
    id: String(r.id),
    slug: String(r.slug),
    nameEn: String(r.name_en),
    nameHi: String(r.name_hi),
    descriptionEn: String(r.description_en),
    descriptionHi: String(r.description_hi),
    pricingType: r.pricing_type as PricingType,
    priceOwnContentPerPage: Number(r.price_own_content_per_page),
    priceResearchPerPage: Number(r.price_research_per_page),
    fixedPrice: r.fixed_price != null ? Number(r.fixed_price) : null,
    minimumPages: Number(r.minimum_pages),
    minOrderPrice: r.min_order_price != null ? Number(r.min_order_price) : null,
    turnaroundEn: String(r.turnaround_en),
    turnaroundHi: String(r.turnaround_hi),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapPackage(r: Row): PricingPackage {
  return {
    id: String(r.id),
    serviceId: String(r.service_id),
    nameEn: String(r.name_en),
    nameHi: String(r.name_hi),
    descriptionEn: String(r.description_en ?? ""),
    descriptionHi: String(r.description_hi ?? ""),
    includedPages: Number(r.included_pages),
    contentOption: r.content_option as ContentOption,
    fixedPrice: Number(r.fixed_price),
    isActive: Boolean(r.is_active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
  };
}

function mapOrder(r: Row): OrderRecord {
  return {
    id: String(r.id),
    orderCode: String(r.order_code),
    customerId: r.customer_id ? String(r.customer_id) : null,
    serviceId: String(r.service_id),
    serviceNameEn: r.service_name_en ? String(r.service_name_en) : undefined,
    serviceNameHi: r.service_name_hi ? String(r.service_name_hi) : undefined,
    packageId: r.package_id ? String(r.package_id) : null,
    packageNameEn: r.package_name_en ? String(r.package_name_en) : null,
    packageNameHi: r.package_name_hi ? String(r.package_name_hi) : null,
    pickupLocationId: r.pickup_location_id ? String(r.pickup_location_id) : null,
    pickupLocationNameEn: r.pickup_location_name_en
      ? String(r.pickup_location_name_en)
      : null,
    pickupLocationNameHi: r.pickup_location_name_hi
      ? String(r.pickup_location_name_hi)
      : null,
    contentOption: r.content_option as ContentOption,
    status: r.status as OrderStatus,
    customerName: String(r.customer_name),
    mobile: String(r.mobile),
    email: r.email ? String(r.email) : null,
    subject: String(r.subject),
    title: String(r.title),
    pageCount: r.page_count != null ? Number(r.page_count) : null,
    deadline: String(r.deadline),
    additionalInstructions: String(r.additional_instructions ?? ""),
    deliveryNote: String(r.delivery_note ?? ""),
    estimatedPrice: Number(r.estimated_price),
    finalPrice: r.final_price != null ? Number(r.final_price) : null,
    priceOverrideReason: r.price_override_reason
      ? String(r.price_override_reason)
      : null,
    isCustomQuote: Boolean(r.is_custom_quote),
    paymentMethod: r.payment_method as PaymentMethod,
    requiredAdvance: Number(r.required_advance),
    amountPaidVerified: Number(r.amount_paid_verified),
    balanceDue: Number(r.balance_due),
    policyAcknowledged: Boolean(r.policy_acknowledged),
    cancellationReason: r.cancellation_reason
      ? String(r.cancellation_reason)
      : null,
    refundStatus: (r.refund_status as RefundStatus) ?? "none",
    refundAmount: Number(r.refund_amount ?? 0),
    refundNote: r.refund_note ? String(r.refund_note) : null,
    adminNotes: String(r.admin_notes ?? ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapPayment(r: Row): PaymentRecord {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: r.order_code ? String(r.order_code) : undefined,
    customerName: r.customer_name ? String(r.customer_name) : undefined,
    method: r.method as PaymentMethod,
    kind: r.kind as PaymentKind,
    amount: Number(r.amount),
    transactionRef: r.transaction_ref ? String(r.transaction_ref) : null,
    proofFileId: r.proof_file_id ? String(r.proof_file_id) : null,
    proofFileName: r.proof_file_name ? String(r.proof_file_name) : null,
    status: r.status as PaymentStatus,
    verifiedBy: r.verified_by ? String(r.verified_by) : null,
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    note: String(r.note ?? ""),
    createdAt: String(r.created_at),
  };
}

function mapReview(r: Row): ReviewRecord {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: r.order_code ? String(r.order_code) : undefined,
    serviceNameEn: r.service_name_en ? String(r.service_name_en) : undefined,
    serviceNameHi: r.service_name_hi ? String(r.service_name_hi) : undefined,
    customerId: r.customer_id ? String(r.customer_id) : null,
    customerName: String(r.customer_name),
    rating: Number(r.rating),
    comment: String(r.comment),
    status: r.status as ReviewStatus,
    adminNote: String(r.admin_note ?? ""),
    createdAt: String(r.created_at),
  };
}

function mapFile(r: Row): UploadedFileMeta {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    purpose: r.purpose as FilePurpose,
    originalName: String(r.original_name),
    storedPath: String(r.stored_path),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    uploadedBy: r.uploaded_by ? String(r.uploaded_by) : null,
    createdAt: String(r.created_at),
  };
}

// ==============================================================================
// Users & Sessions
// ==============================================================================
export function countAdminUsers(): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'")
    .get() as { c: number };
  return row.c;
}

export function createUser(params: {
  role: UserRole;
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  collegeDepartment?: string;
  yearSemester?: string;
}): UserProfile {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, role, full_name, email, mobile, password_hash, college_department, year_semester, preferred_lang, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'en', ?, ?)`
  ).run(
    id,
    params.role,
    params.fullName.trim(),
    params.email.trim().toLowerCase(),
    params.mobile,
    hashPassword(params.password),
    params.collegeDepartment?.trim() ?? "",
    params.yearSemester?.trim() ?? "",
    now,
    now
  );
  return getUserById(id)!;
}

export function getUserById(id: string): UserProfile | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined;
  return row ? mapUser(row) : null;
}

export function findUserWithPasswordByEmail(
  email: string
): { user: UserProfile; passwordHash: string } | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as Row | undefined;
  if (!row) return null;
  return { user: mapUser(row), passwordHash: String(row.password_hash) };
}

export function updateUserProfile(
  id: string,
  data: {
    fullName: string;
    mobile: string;
    collegeDepartment: string;
    yearSemester: string;
    preferredLang: Lang;
  }
): UserProfile | null {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE users SET full_name = ?, mobile = ?, college_department = ?, year_semester = ?, preferred_lang = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      data.fullName,
      data.mobile,
      data.collegeDepartment,
      data.yearSemester,
      data.preferredLang,
      now,
      id
    );
  return getUserById(id);
}

export function updateUserPassword(id: string, newPassword: string) {
  const now = new Date().toISOString();
  getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(hashPassword(newPassword), now, id);
}

export function listCustomers(): Array<UserProfile & { orderCount: number; totalSpent: number }> {
  const rows = getDb()
    .prepare(
      `SELECT u.*,
        COUNT(o.id) as order_count,
        COALESCE(SUM(o.amount_paid_verified), 0) as total_spent
       FROM users u
       LEFT JOIN orders o ON o.customer_id = u.id
       WHERE u.role = 'customer'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    )
    .all() as Row[];
  return rows.map((r) => ({
    ...mapUser(r),
    orderCount: Number(r.order_count ?? 0),
    totalSpent: Number(r.total_spent ?? 0),
  }));
}

export function createSession(userId: string, token: string, ttlDays = 7) {
  const now = new Date();
  const exp = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
  getDb()
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(hashToken(token), userId, exp.toISOString(), now.toISOString());
}

export function getUserBySessionToken(token: string): UserProfile | null {
  const db = getDb();
  const hashed = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at as session_expires
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(hashed) as Row | undefined;
  if (!row) return null;
  if (new Date(String(row.session_expires)).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashed);
    return null;
  }
  return mapUser(row);
}

export function deleteSession(token: string) {
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

// ==============================================================================
// Settings, Locations, Services, Packages
// ==============================================================================
export function getSettings(): BusinessSettings {
  const row = getDb().prepare("SELECT * FROM business_settings WHERE id = 1").get() as Row;
  return mapSettings(row);
}

export function updateSettings(data: Omit<BusinessSettings, "id" | "upiAdvancePercent" | "updatedAt">): BusinessSettings {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE business_settings SET
        business_name = ?, tagline_en = ?, tagline_hi = ?, upi_id = ?, upi_merchant_name = ?,
        whatsapp_number = ?, contact_email = ?, campus_name = ?, operating_hours_en = ?, operating_hours_hi = ?,
        minimum_order_amount = ?, cash_advance_percent = ?, upi_advance_percent = 100,
        materials_included_note_en = ?, materials_included_note_hi = ?,
        cancellation_policy_en = ?, cancellation_policy_hi = ?, updated_at = ?
       WHERE id = 1`
    )
    .run(
      data.businessName,
      data.taglineEn,
      data.taglineHi,
      data.upiId,
      data.upiMerchantName,
      data.whatsappNumber,
      data.contactEmail,
      data.campusName,
      data.operatingHoursEn,
      data.operatingHoursHi,
      data.minimumOrderAmount,
      data.cashAdvancePercent,
      data.materialsIncludedNoteEn,
      data.materialsIncludedNoteHi,
      data.cancellationPolicyEn,
      data.cancellationPolicyHi,
      now
    );
  return getSettings();
}

export function listLocations(activeOnly = false): PickupLocation[] {
  const sql = activeOnly
    ? "SELECT * FROM pickup_locations WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC"
    : "SELECT * FROM pickup_locations ORDER BY sort_order ASC, created_at ASC";
  return (getDb().prepare(sql).all() as Row[]).map(mapLocation);
}

export function createLocation(data: Omit<PickupLocation, "id" | "createdAt">): PickupLocation {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO pickup_locations (id, name_en, name_hi, description_en, description_hi, is_active, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, data.nameEn, data.nameHi, data.descriptionEn, data.descriptionHi, data.isActive ? 1 : 0, data.sortOrder, now);
  const row = getDb().prepare("SELECT * FROM pickup_locations WHERE id = ?").get(id) as Row;
  return mapLocation(row);
}

export function updateLocation(id: string, data: Omit<PickupLocation, "id" | "createdAt">): PickupLocation | null {
  getDb()
    .prepare(
      `UPDATE pickup_locations SET name_en = ?, name_hi = ?, description_en = ?, description_hi = ?, is_active = ?, sort_order = ? WHERE id = ?`
    )
    .run(data.nameEn, data.nameHi, data.descriptionEn, data.descriptionHi, data.isActive ? 1 : 0, data.sortOrder, id);
  const row = getDb().prepare("SELECT * FROM pickup_locations WHERE id = ?").get(id) as Row | undefined;
  return row ? mapLocation(row) : null;
}

export function deleteLocation(id: string): boolean {
  const res = getDb().prepare("DELETE FROM pickup_locations WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

export function listServices(activeOnly = false): ServiceItem[] {
  const sql = activeOnly
    ? "SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC"
    : "SELECT * FROM services ORDER BY sort_order ASC, created_at ASC";
  return (getDb().prepare(sql).all() as Row[]).map(mapService);
}

export function getServiceById(id: string): ServiceItem | null {
  const row = getDb().prepare("SELECT * FROM services WHERE id = ?").get(id) as Row | undefined;
  return row ? mapService(row) : null;
}

export function createService(data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">): ServiceItem {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO services (
        id, slug, name_en, name_hi, description_en, description_hi,
        pricing_type, price_own_content_per_page, price_research_per_page,
        fixed_price, minimum_pages, min_order_price, turnaround_en, turnaround_hi,
        is_active, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      data.slug,
      data.nameEn,
      data.nameHi,
      data.descriptionEn,
      data.descriptionHi,
      data.pricingType,
      data.priceOwnContentPerPage,
      data.priceResearchPerPage,
      data.fixedPrice ?? null,
      data.minimumPages,
      data.minOrderPrice ?? null,
      data.turnaroundEn,
      data.turnaroundHi,
      data.isActive ? 1 : 0,
      data.sortOrder,
      now,
      now
    );
  return getServiceById(id)!;
}

export function updateService(id: string, data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">): ServiceItem | null {
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `UPDATE services SET
        slug = ?, name_en = ?, name_hi = ?, description_en = ?, description_hi = ?,
        pricing_type = ?, price_own_content_per_page = ?, price_research_per_page = ?,
        fixed_price = ?, minimum_pages = ?, min_order_price = ?, turnaround_en = ?, turnaround_hi = ?,
        is_active = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      data.slug,
      data.nameEn,
      data.nameHi,
      data.descriptionEn,
      data.descriptionHi,
      data.pricingType,
      data.priceOwnContentPerPage,
      data.priceResearchPerPage,
      data.fixedPrice ?? null,
      data.minimumPages,
      data.minOrderPrice ?? null,
      data.turnaroundEn,
      data.turnaroundHi,
      data.isActive ? 1 : 0,
      data.sortOrder,
      now,
      id
    );
  return getServiceById(id);
}

export function deleteService(id: string): { ok: boolean; error?: string } {
  const usage = getDb()
    .prepare("SELECT COUNT(*) as c FROM orders WHERE service_id = ?")
    .get(id) as { c: number };
  if (usage.c > 0) {
    return {
      ok: false,
      error: "Cannot delete a service that has existing orders. Disable it instead.",
    };
  }
  const res = getDb().prepare("DELETE FROM services WHERE id = ?").run(id);
  return { ok: Number(res.changes) > 0 };
}

export function listPackages(activeOnly = false): PricingPackage[] {
  const sql = activeOnly
    ? "SELECT * FROM pricing_packages WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC"
    : "SELECT * FROM pricing_packages ORDER BY sort_order ASC, created_at ASC";
  return (getDb().prepare(sql).all() as Row[]).map(mapPackage);
}

export function getPackageById(id: string): PricingPackage | null {
  const row = getDb().prepare("SELECT * FROM pricing_packages WHERE id = ?").get(id) as Row | undefined;
  return row ? mapPackage(row) : null;
}

export function createPackage(data: Omit<PricingPackage, "id" | "createdAt">): PricingPackage {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO pricing_packages (id, service_id, name_en, name_hi, description_en, description_hi, included_pages, content_option, fixed_price, is_active, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      data.serviceId,
      data.nameEn,
      data.nameHi,
      data.descriptionEn,
      data.descriptionHi,
      data.includedPages,
      data.contentOption,
      data.fixedPrice,
      data.isActive ? 1 : 0,
      data.sortOrder,
      now
    );
  return getPackageById(id)!;
}

export function updatePackage(id: string, data: Omit<PricingPackage, "id" | "createdAt">): PricingPackage | null {
  getDb()
    .prepare(
      `UPDATE pricing_packages SET service_id = ?, name_en = ?, name_hi = ?, description_en = ?, description_hi = ?, included_pages = ?, content_option = ?, fixed_price = ?, is_active = ?, sort_order = ? WHERE id = ?`
    )
    .run(
      data.serviceId,
      data.nameEn,
      data.nameHi,
      data.descriptionEn,
      data.descriptionHi,
      data.includedPages,
      data.contentOption,
      data.fixedPrice,
      data.isActive ? 1 : 0,
      data.sortOrder,
      id
    );
  return getPackageById(id);
}

export function deletePackage(id: string): boolean {
  const res = getDb().prepare("DELETE FROM pricing_packages WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

// ==============================================================================
// Order Code Generation & Orders
// ==============================================================================
function nextOrderCode(db: DatabaseSync): string {
  const yr = new Date().getFullYear();
  db.prepare(
    `INSERT INTO order_counters (year, last_number) VALUES (?, 1)
     ON CONFLICT(year) DO UPDATE SET last_number = last_number + 1`
  ).run(yr);
  const row = db
    .prepare("SELECT last_number FROM order_counters WHERE year = ?")
    .get(yr) as { last_number: number };
  return `INK-${yr}-${String(row.last_number).padStart(5, "0")}`;
}

export function saveUploadedFileToDisk(buffer: Buffer, ext: string): string {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const storedName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, storedName);
  fs.writeFileSync(fullPath, buffer, { mode: 0o600 });
  return storedName;
}

export function readUploadedFileFromDisk(storedPath: string): Buffer | null {
  const safeBase = path.basename(storedPath);
  const fullPath = path.join(UPLOAD_DIR, safeBase);
  if (!fullPath.startsWith(UPLOAD_DIR)) return null;
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export function createOrderRecord(params: {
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
  assignmentFiles: Array<{ originalName: string; storedPath: string; mimeType: string; sizeBytes: number }>;
  proofFile?: { originalName: string; storedPath: string; mimeType: string; sizeBytes: number } | null;
  initialNotificationMessage: string;
}): OrderDetail {
  const db = getDb();
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const orderCode = nextOrderCode(db);

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO orders (
        id, order_code, customer_id, service_id, package_id, pickup_location_id,
        content_option, status, customer_name, mobile, email, subject, title,
        page_count, deadline, additional_instructions, delivery_note,
        estimated_price, final_price, is_custom_quote, payment_method,
        required_advance, amount_paid_verified, balance_due, policy_acknowledged,
        refund_status, refund_amount, admin_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?, ?, '', ?, NULL, ?, ?, ?, 0, ?, ?, 'none', 0, '', ?, ?)`
    ).run(
      orderId,
      orderCode,
      params.customerId,
      params.serviceId,
      params.packageId,
      params.pickupLocationId,
      params.contentOption,
      params.customerName,
      params.mobile,
      params.email,
      params.subject,
      params.title,
      params.pageCount,
      params.deadline,
      params.additionalInstructions,
      params.estimatedPrice,
      params.isCustomQuote ? 1 : 0,
      params.paymentMethod,
      params.requiredAdvance,
      params.estimatedPrice,
      params.policyAcknowledged ? 1 : 0,
      now,
      now
    );

    db.prepare(
      `INSERT INTO order_status_history (id, order_id, status, note, changed_by, created_at)
       VALUES (?, ?, 'received', 'Order received and awaiting admin review.', ?, ?)`
    ).run(crypto.randomUUID(), orderId, params.customerId, now);

    const insertFile = db.prepare(
      `INSERT INTO uploaded_files (id, order_id, purpose, original_name, stored_path, mime_type, size_bytes, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const f of params.assignmentFiles) {
      insertFile.run(
        crypto.randomUUID(),
        orderId,
        "assignment_input",
        escapeFilename(f.originalName),
        f.storedPath,
        f.mimeType,
        f.sizeBytes,
        params.customerId,
        now
      );
    }

    let proofFileId: string | null = null;
    if (params.proofFile) {
      proofFileId = crypto.randomUUID();
      insertFile.run(
        proofFileId,
        orderId,
        "payment_proof",
        escapeFilename(params.proofFile.originalName),
        params.proofFile.storedPath,
        params.proofFile.mimeType,
        params.proofFile.sizeBytes,
        params.customerId,
        now
      );
    }

    // Record a PENDING payment entry ONLY if proof or transaction ref was provided (never auto-verified!)
    if (proofFileId || (params.transactionRef && params.transactionRef.trim().length > 0)) {
      db.prepare(
        `INSERT INTO payments (id, order_id, method, kind, amount, transaction_ref, proof_file_id, status, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
      ).run(
        crypto.randomUUID(),
        orderId,
        params.paymentMethod,
        params.paymentMethod === "cash" ? "advance" : "full",
        params.requiredAdvance,
        params.transactionRef?.trim() || null,
        proofFileId,
        "Submitted during order placement — awaiting manual admin verification.",
        now
      );
    }

    db.prepare(
      `INSERT INTO notifications_log (id, order_id, channel, event_type, recipient, message, status, created_at)
       VALUES (?, ?, 'whatsapp_click_to_chat', 'order_received', ?, ?, 'prepared', ?)`
    ).run(crypto.randomUUID(), orderId, params.mobile, params.initialNotificationMessage, now);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getOrderDetailById(orderId)!;
}

const ORDER_JOIN_SQL = `
  SELECT o.*,
    s.name_en as service_name_en, s.name_hi as service_name_hi,
    p.name_en as package_name_en, p.name_hi as package_name_hi,
    l.name_en as pickup_location_name_en, l.name_hi as pickup_location_name_hi
  FROM orders o
  LEFT JOIN services s ON s.id = o.service_id
  LEFT JOIN pricing_packages p ON p.id = o.package_id
  LEFT JOIN pickup_locations l ON l.id = o.pickup_location_id
`;

export function getOrderDetailById(orderId: string): OrderDetail | null {
  const db = getDb();
  const row = db
    .prepare(`${ORDER_JOIN_SQL} WHERE o.id = ?`)
    .get(orderId) as Row | undefined;
  if (!row) return null;

  const base = mapOrder(row);
  const historyRows = db
    .prepare("SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC")
    .all(orderId) as Row[];
  const fileRows = db
    .prepare("SELECT id, order_id, purpose, original_name, mime_type, size_bytes, uploaded_by, created_at FROM uploaded_files WHERE order_id = ? ORDER BY created_at ASC")
    .all(orderId) as Row[];
  const paymentRows = db
    .prepare(
      `SELECT py.*, f.original_name as proof_file_name
       FROM payments py
       LEFT JOIN uploaded_files f ON f.id = py.proof_file_id
       WHERE py.order_id = ?
       ORDER BY py.created_at DESC`
    )
    .all(orderId) as Row[];
  const reviewRow = db
    .prepare("SELECT * FROM reviews WHERE order_id = ?")
    .get(orderId) as Row | undefined;

  return {
    ...base,
    history: historyRows.map((h) => ({
      id: String(h.id),
      orderId: String(h.order_id),
      status: h.status as OrderStatus,
      note: String(h.note ?? ""),
      changedBy: h.changed_by ? String(h.changed_by) : null,
      createdAt: String(h.created_at),
    })),
    files: fileRows.map((f) => ({
      id: String(f.id),
      orderId: String(f.order_id),
      purpose: f.purpose as FilePurpose,
      originalName: String(f.original_name),
      mimeType: String(f.mime_type),
      sizeBytes: Number(f.size_bytes),
      uploadedBy: f.uploaded_by ? String(f.uploaded_by) : null,
      createdAt: String(f.created_at),
    })),
    payments: paymentRows.map(mapPayment),
    review: reviewRow ? mapReview(reviewRow) : null,
  };
}

export function getOrderDetailByCodeAndMobile(
  orderCode: string,
  mobile: string
): OrderDetail | null {
  const row = getDb()
    .prepare("SELECT id FROM orders WHERE order_code = ? AND mobile = ?")
    .get(orderCode.toUpperCase(), mobile) as { id: string } | undefined;
  if (!row) return null;
  return getOrderDetailById(row.id);
}

export function listOrdersForCustomer(customerId: string): OrderRecord[] {
  const rows = getDb()
    .prepare(`${ORDER_JOIN_SQL} WHERE o.customer_id = ? ORDER BY o.created_at DESC`)
    .all(customerId) as Row[];
  return rows.map(mapOrder);
}

export function listAllOrders(filters?: { status?: string; search?: string }): OrderRecord[] {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.status && filters.status !== "all") {
    clauses.push("o.status = ?");
    params.push(filters.status);
  }
  if (filters?.search && filters.search.trim().length > 0) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push(
      "(LOWER(o.order_code) LIKE ? OR LOWER(o.customer_name) LIKE ? OR o.mobile LIKE ? OR LOWER(o.subject) LIKE ? OR LOWER(o.title) LIKE ?)"
    );
    params.push(q, q, q, q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = getDb()
    .prepare(`${ORDER_JOIN_SQL} ${where} ORDER BY o.created_at DESC`)
    .all(...params) as Row[];
  return rows.map(mapOrder);
}

export function recalculateOrderPaymentTotals(orderId: string) {
  const db = getDb();
  const settings = getSettings();
  const orderRow = db
    .prepare("SELECT estimated_price, final_price, payment_method FROM orders WHERE id = ?")
    .get(orderId) as { estimated_price: number; final_price: number | null; payment_method: PaymentMethod } | undefined;
  if (!orderRow) return;

  const paidRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM payments
       WHERE order_id = ? AND status = 'verified' AND kind != 'refund'`
    )
    .get(orderId) as { total: number };

  const amountPaidVerified = roundINR(Number(paidRow.total ?? 0));
  const { requiredAdvance, balanceDue } = computeOrderBalances({
    estimatedPrice: Number(orderRow.estimated_price),
    finalPrice: orderRow.final_price != null ? Number(orderRow.final_price) : null,
    paymentMethod: orderRow.payment_method,
    cashAdvancePercent: settings.cashAdvancePercent,
    amountPaidVerified,
  });

  db.prepare(
    `UPDATE orders SET amount_paid_verified = ?, required_advance = ?, balance_due = ?, updated_at = ? WHERE id = ?`
  ).run(amountPaidVerified, requiredAdvance, balanceDue, new Date().toISOString(), orderId);
}

export function updateOrderByAdmin(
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
): OrderDetail | null {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(orderId) as Row | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextStatus = data.status ?? (existing.status as OrderStatus);
  const nextDeliveryNote = data.deliveryNote ?? String(existing.delivery_note ?? "");
  const nextPickupId = data.pickupLocationId ?? (existing.pickup_location_id ? String(existing.pickup_location_id) : null);
  const nextFinalPrice = data.finalPrice !== undefined ? data.finalPrice : (existing.final_price != null ? Number(existing.final_price) : null);
  const nextOverrideReason = data.priceOverrideReason !== undefined ? data.priceOverrideReason : (existing.price_override_reason ? String(existing.price_override_reason) : null);
  const nextAdminNotes = data.adminNotes ?? String(existing.admin_notes ?? "");
  const nextRefundStatus = data.refundStatus ?? (existing.refund_status as RefundStatus);
  const nextRefundAmount = data.refundAmount ?? Number(existing.refund_amount ?? 0);
  const nextRefundNote = data.refundNote !== undefined ? data.refundNote : (existing.refund_note ? String(existing.refund_note) : null);

  db.prepare(
    `UPDATE orders SET
      status = ?, delivery_note = ?, pickup_location_id = ?,
      final_price = ?, price_override_reason = ?, admin_notes = ?,
      refund_status = ?, refund_amount = ?, refund_note = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextStatus,
    nextDeliveryNote,
    nextPickupId,
    nextFinalPrice,
    nextOverrideReason,
    nextAdminNotes,
    nextRefundStatus,
    nextRefundAmount,
    nextRefundNote,
    now,
    orderId
  );

  if (data.status && (data.status !== existing.status || data.statusNote)) {
    db.prepare(
      `INSERT INTO order_status_history (id, order_id, status, note, changed_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      orderId,
      data.status,
      data.statusNote?.trim() || `Status updated to ${data.status.replace(/_/g, " ")}.`,
      adminId,
      now
    );
  }

  recalculateOrderPaymentTotals(orderId);
  return getOrderDetailById(orderId);
}

export function requestOrderCancellation(orderId: string, reason: string): OrderDetail | null {
  const db = getDb();
  const existing = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: OrderStatus } | undefined;
  if (!existing) return null;
  if (existing.status === "delivered" || existing.status === "cancelled") {
    return null;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE orders SET cancellation_reason = ?, refund_status = 'requested', updated_at = ? WHERE id = ?`
  ).run(reason, now, orderId);
  db.prepare(
    `INSERT INTO order_status_history (id, order_id, status, note, changed_by, created_at)
     VALUES (?, ?, ?, ?, NULL, ?)`
  ).run(crypto.randomUUID(), orderId, existing.status, `Customer requested cancellation: ${reason}`, now);
  return getOrderDetailById(orderId);
}

// ==============================================================================
// Payments
// ==============================================================================
export function submitCustomerPaymentProof(params: {
  orderId: string;
  method: PaymentMethod;
  kind: PaymentKind;
  amount: number;
  transactionRef: string;
  proofFile?: { originalName: string; storedPath: string; mimeType: string; sizeBytes: number } | null;
  uploadedBy: string | null;
}): PaymentRecord {
  const db = getDb();
  const now = new Date().toISOString();
  let proofFileId: string | null = null;

  if (params.proofFile) {
    proofFileId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO uploaded_files (id, order_id, purpose, original_name, stored_path, mime_type, size_bytes, uploaded_by, created_at)
       VALUES (?, ?, 'payment_proof', ?, ?, ?, ?, ?, ?)`
    ).run(
      proofFileId,
      params.orderId,
      escapeFilename(params.proofFile.originalName),
      params.proofFile.storedPath,
      params.proofFile.mimeType,
      params.proofFile.sizeBytes,
      params.uploadedBy,
      now
    );
  }

  const paymentId = crypto.randomUUID();
  // NEVER auto-verify customer uploaded payment screenshots!
  db.prepare(
    `INSERT INTO payments (id, order_id, method, kind, amount, transaction_ref, proof_file_id, status, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'Submitted by customer — pending manual verification.', ?)`
  ).run(
    paymentId,
    params.orderId,
    params.method,
    params.kind,
    params.amount,
    params.transactionRef.trim() || null,
    proofFileId,
    now
  );

  const row = db
    .prepare(
      `SELECT py.*, f.original_name as proof_file_name
       FROM payments py LEFT JOIN uploaded_files f ON f.id = py.proof_file_id
       WHERE py.id = ?`
    )
    .get(paymentId) as Row;
  return mapPayment(row);
}

export function listAllPayments(statusFilter?: string): PaymentRecord[] {
  const where = statusFilter && statusFilter !== "all" ? "WHERE py.status = ?" : "";
  const params = statusFilter && statusFilter !== "all" ? [statusFilter] : [];
  const rows = getDb()
    .prepare(
      `SELECT py.*, o.order_code, o.customer_name, f.original_name as proof_file_name
       FROM payments py
       JOIN orders o ON o.id = py.order_id
       LEFT JOIN uploaded_files f ON f.id = py.proof_file_id
       ${where}
       ORDER BY py.created_at DESC`
    )
    .all(...params) as Row[];
  return rows.map(mapPayment);
}

export function adminVerifyOrRejectPayment(
  paymentId: string,
  adminId: string,
  decision: "verified" | "rejected",
  note?: string
): PaymentRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT order_id FROM payments WHERE id = ?").get(paymentId) as { order_id: string } | undefined;
  if (!row) return null;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE payments SET status = ?, verified_by = ?, verified_at = ?, note = COALESCE(?, note) WHERE id = ?`
  ).run(decision, adminId, now, note?.trim() || null, paymentId);

  recalculateOrderPaymentTotals(row.order_id);

  const updated = db
    .prepare(
      `SELECT py.*, o.order_code, o.customer_name, f.original_name as proof_file_name
       FROM payments py JOIN orders o ON o.id = py.order_id
       LEFT JOIN uploaded_files f ON f.id = py.proof_file_id
       WHERE py.id = ?`
    )
    .get(paymentId) as Row;
  return mapPayment(updated);
}

export function adminRecordCashPayment(params: {
  orderId: string;
  adminId: string;
  kind: "advance" | "balance" | "full";
  amount: number;
  note?: string;
}): PaymentRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const paymentId = crypto.randomUUID();

  db.prepare(
    `INSERT INTO payments (id, order_id, method, kind, amount, transaction_ref, proof_file_id, status, verified_by, verified_at, note, created_at)
     VALUES (?, ?, 'cash', ?, ?, NULL, NULL, 'verified', ?, ?, ?, ?)`
  ).run(
    paymentId,
    params.orderId,
    params.kind,
    roundINR(params.amount),
    params.adminId,
    now,
    params.note?.trim() || "Cash payment recorded manually by admin.",
    now
  );

  recalculateOrderPaymentTotals(params.orderId);

  const row = db
    .prepare(
      `SELECT py.*, o.order_code, o.customer_name, f.original_name as proof_file_name
       FROM payments py JOIN orders o ON o.id = py.order_id
       LEFT JOIN uploaded_files f ON f.id = py.proof_file_id
       WHERE py.id = ?`
    )
    .get(paymentId) as Row;
  return mapPayment(row);
}

// ==============================================================================
// Files
// ==============================================================================
export function getUploadedFileById(fileId: string): (UploadedFileMeta & { orderCode: string; orderMobile: string; orderCustomerId: string | null }) | null {
  const row = getDb()
    .prepare(
      `SELECT f.*, o.order_code, o.mobile as order_mobile, o.customer_id as order_customer_id
       FROM uploaded_files f
       JOIN orders o ON o.id = f.order_id
       WHERE f.id = ?`
    )
    .get(fileId) as Row | undefined;
  if (!row) return null;
  return {
    ...mapFile(row),
    orderCode: String(row.order_code),
    orderMobile: String(row.order_mobile),
    orderCustomerId: row.order_customer_id ? String(row.order_customer_id) : null,
  };
}

// ==============================================================================
// Expenses & Reports
// ==============================================================================
export function listExpenses(): ExpenseRecord[] {
  const rows = getDb()
    .prepare("SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC")
    .all() as Row[];
  return rows.map((r) => ({
    id: String(r.id),
    category: String(r.category),
    description: String(r.description),
    amount: Number(r.amount),
    expenseDate: String(r.expense_date),
    createdBy: r.created_by ? String(r.created_by) : null,
    createdAt: String(r.created_at),
  }));
}

export function createExpense(data: {
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdBy: string;
}): ExpenseRecord {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO expenses (id, category, description, amount, expense_date, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, data.category, data.description, roundINR(data.amount), data.expenseDate, data.createdBy, now);
  return { id, ...data, createdAt: now };
}

export function deleteExpense(id: string): boolean {
  const res = getDb().prepare("DELETE FROM expenses WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

// ==============================================================================
// Reviews
// ==============================================================================
export function listApprovedReviews(): ReviewRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT r.*, o.order_code, s.name_en as service_name_en, s.name_hi as service_name_hi
       FROM reviews r
       JOIN orders o ON o.id = r.order_id
       JOIN services s ON s.id = o.service_id
       WHERE r.status = 'approved'
       ORDER BY r.created_at DESC`
    )
    .all() as Row[];
  return rows.map(mapReview);
}

export function listAllReviews(): ReviewRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT r.*, o.order_code, s.name_en as service_name_en, s.name_hi as service_name_hi
       FROM reviews r
       JOIN orders o ON o.id = r.order_id
       JOIN services s ON s.id = o.service_id
       ORDER BY r.created_at DESC`
    )
    .all() as Row[];
  return rows.map(mapReview);
}

export function createReview(params: {
  orderId: string;
  customerId: string | null;
  customerName: string;
  rating: number;
  comment: string;
}): ReviewRecord {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO reviews (id, order_id, customer_id, customer_name, rating, comment, status, admin_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', '', ?)`
    )
    .run(id, params.orderId, params.customerId, params.customerName, params.rating, params.comment, now);
  const row = getDb().prepare("SELECT * FROM reviews WHERE id = ?").get(id) as Row;
  return mapReview(row);
}

export function updateReviewStatus(id: string, status: ReviewStatus, adminNote = ""): ReviewRecord | null {
  getDb()
    .prepare("UPDATE reviews SET status = ?, admin_note = ? WHERE id = ?")
    .run(status, adminNote, id);
  const row = getDb().prepare("SELECT * FROM reviews WHERE id = ?").get(id) as Row | undefined;
  return row ? mapReview(row) : null;
}

export function deleteReview(id: string): boolean {
  const res = getDb().prepare("DELETE FROM reviews WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

// ==============================================================================
// Notifications Log
// ==============================================================================
export function logNotification(params: {
  orderId: string;
  channel?: string;
  eventType: string;
  recipient: string;
  message: string;
  status?: string;
}) {
  getDb()
    .prepare(
      `INSERT INTO notifications_log (id, order_id, channel, event_type, recipient, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      crypto.randomUUID(),
      params.orderId,
      params.channel ?? "whatsapp_click_to_chat",
      params.eventType,
      params.recipient,
      params.message,
      params.status ?? "prepared",
      new Date().toISOString()
    );
}

export function listNotifications(limit = 50): NotificationLogRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT n.*, o.order_code
       FROM notifications_log n
       JOIN orders o ON o.id = n.order_id
       ORDER BY n.created_at DESC
       LIMIT ?`
    )
    .all(limit) as Row[];
  return rows.map((r) => ({
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: String(r.order_code),
    channel: String(r.channel),
    eventType: String(r.event_type),
    recipient: String(r.recipient),
    message: String(r.message),
    status: String(r.status),
    createdAt: String(r.created_at),
  }));
}

// ==============================================================================
// Admin Overview Stats
// ==============================================================================
export function getAdminOverviewStats(): AdminOverviewStats {
  const db = getDb();

  const orderAgg = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status IN ('received', 'accepted') THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status IN ('completed', 'out_for_delivery', 'delivered') THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
        COALESCE(SUM(CASE WHEN status != 'cancelled' THEN balance_due ELSE 0 END), 0) as pending_balance,
        COALESCE(SUM(refund_amount), 0) as total_refunds
       FROM orders`
    )
    .get() as Row;

  const revRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM payments WHERE status = 'verified' AND kind != 'refund'`
    )
    .get() as { total: number };

  const pendingProofsRow = db
    .prepare("SELECT COUNT(*) as c FROM payments WHERE status = 'pending'")
    .get() as { c: number };

  const pendingBalanceOrdersRow = db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status != 'cancelled' AND balance_due > 0")
    .get() as { c: number };

  const expRow = db
    .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM expenses")
    .get() as { total: number };

  const custRow = db
    .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'")
    .get() as { c: number };

  const pendingReviewsRow = db
    .prepare("SELECT COUNT(*) as c FROM reviews WHERE status = 'pending'")
    .get() as { c: number };

  const totalRevenue = roundINR(Number(revRow.total ?? 0));
  const totalExpenses = roundINR(Number(expRow.total ?? 0));
  const totalRefunds = roundINR(Number(orderAgg.total_refunds ?? 0));
  const netProfit = roundINR(totalRevenue - totalExpenses - totalRefunds);

  // Build 6-month rollup
  const monthlyMap = new Map<string, { month: string; revenue: number; expenses: number; orders: number }>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthlyMap.set(key, { month: key, revenue: 0, expenses: 0, orders: 0 });
  }

  const orderMonths = db
    .prepare("SELECT substr(created_at, 1, 7) as m, COUNT(*) as c FROM orders GROUP BY m")
    .all() as Array<{ m: string; c: number }>;
  for (const r of orderMonths) {
    const entry = monthlyMap.get(r.m);
    if (entry) entry.orders = Number(r.c);
  }

  const payMonths = db
    .prepare(
      "SELECT substr(created_at, 1, 7) as m, COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'verified' AND kind != 'refund' GROUP BY m"
    )
    .all() as Array<{ m: string; total: number }>;
  for (const r of payMonths) {
    const entry = monthlyMap.get(r.m);
    if (entry) entry.revenue = roundINR(Number(r.total));
  }

  const expMonths = db
    .prepare("SELECT substr(expense_date, 1, 7) as m, COALESCE(SUM(amount), 0) as total FROM expenses GROUP BY m")
    .all() as Array<{ m: string; total: number }>;
  for (const r of expMonths) {
    const entry = monthlyMap.get(r.m);
    if (entry) entry.expenses = roundINR(Number(r.total));
  }

  const catRows = db
    .prepare("SELECT category, COALESCE(SUM(amount), 0) as total FROM expenses GROUP BY category ORDER BY total DESC")
    .all() as Array<{ category: string; total: number }>;

  return {
    totalOrders: Number(orderAgg.total ?? 0),
    pendingOrders: Number(orderAgg.pending ?? 0),
    inProgressOrders: Number(orderAgg.in_progress ?? 0),
    completedOrders: Number(orderAgg.completed ?? 0),
    cancelledOrders: Number(orderAgg.cancelled ?? 0),
    totalRevenue,
    pendingPaymentsAmount: roundINR(Number(orderAgg.pending_balance ?? 0)),
    pendingPaymentsCount: Number(pendingBalanceOrdersRow.c ?? 0),
    pendingProofsCount: Number(pendingProofsRow.c ?? 0),
    totalExpenses,
    totalRefunds,
    netProfit,
    totalCustomers: Number(custRow.c ?? 0),
    pendingReviewsCount: Number(pendingReviewsRow.c ?? 0),
    monthlyStats: Array.from(monthlyMap.values()),
    expenseByCategory: catRows.map((c) => ({
      category: c.category,
      total: roundINR(Number(c.total)),
    })),
  };
}
