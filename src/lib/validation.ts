import { z } from "zod";

export const indianMobileRegex = /^(?:\+?91[\s-]?)?[6-9]\d{9}$/;

export function normalizeMobile(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits.slice(-10);
}

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(120),
  mobile: z
    .string()
    .trim()
    .regex(indianMobileRegex, "Enter a valid 10-digit Indian mobile number"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  collegeDepartment: z.string().trim().max(100).optional().default(""),
  yearSemester: z.string().trim().max(50).optional().default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  mobile: z.string().trim().regex(indianMobileRegex, "Enter a valid 10-digit mobile number"),
  collegeDepartment: z.string().trim().max(100).optional().default(""),
  yearSemester: z.string().trim().max(50).optional().default(""),
  preferredLang: z.enum(["en", "hi"]).optional().default("en"),
});

export const createOrderSchema = z.object({
  serviceId: z.string().trim().min(1, "Please select a service"),
  packageId: z.string().trim().optional().nullable(),
  contentOption: z.enum(["own_content", "research_support"]),
  pickupLocationId: z.string().trim().min(1, "Please choose a campus pickup location"),
  customerName: z.string().trim().min(2, "Full name is required").max(80),
  mobile: z
    .string()
    .trim()
    .regex(indianMobileRegex, "Enter a valid 10-digit Indian mobile number"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .max(120)
    .optional()
    .or(z.literal("")),
  subject: z.string().trim().min(2, "Subject is required").max(100),
  title: z.string().trim().min(3, "Assignment title/topic is required").max(160),
  pageCount: z
    .union([z.number().int().min(1).max(500), z.null(), z.undefined()])
    .transform((v) => (typeof v === "number" ? v : null)),
  deadline: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid deadline date"),
  additionalInstructions: z.string().trim().max(1500).optional().default(""),
  paymentMethod: z.enum(["upi_qr", "upi_link", "cash"]),
  transactionRef: z.string().trim().max(80).optional().default(""),
  policyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message: "Please read and accept the cancellation & refund policy before confirming",
    }),
  }),
});

export const trackOrderSchema = z.object({
  orderCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^INK-\d{4}-\d{5}$/, "Order ID format should be like INK-2026-00001"),
  mobile: z
    .string()
    .trim()
    .regex(indianMobileRegex, "Enter the 10-digit mobile number used for this order"),
});

export const reviewSchema = z.object({
  orderCode: z.string().trim().toUpperCase().regex(/^INK-\d{4}-\d{5}$/),
  mobile: z.string().trim().regex(indianMobileRegex).optional(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Please share at least 10 characters").max(600),
});

export const cancellationRequestSchema = z.object({
  reason: z.string().trim().min(5, "Please explain why you want to cancel").max(500),
});

export const adminOrderUpdateSchema = z.object({
  status: z
    .enum([
      "received",
      "accepted",
      "in_progress",
      "completed",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ])
    .optional(),
  statusNote: z.string().trim().max(400).optional(),
  deliveryNote: z.string().trim().max(400).optional(),
  pickupLocationId: z.string().trim().optional(),
  finalPrice: z.number().min(0).max(100000).nullable().optional(),
  priceOverrideReason: z.string().trim().max(300).optional(),
  adminNotes: z.string().trim().max(1000).optional(),
  refundStatus: z.enum(["none", "requested", "approved", "partial", "rejected"]).optional(),
  refundAmount: z.number().min(0).max(100000).optional(),
  refundNote: z.string().trim().max(400).optional(),
});

export const adminPaymentActionSchema = z.object({
  action: z.enum(["verify", "reject", "record_cash"]),
  paymentId: z.string().trim().optional(),
  orderId: z.string().trim().optional(),
  kind: z.enum(["advance", "balance", "full"]).optional(),
  amount: z.number().positive().max(100000).optional(),
  transactionRef: z.string().trim().max(80).optional(),
  note: z.string().trim().max(400).optional(),
});

export const serviceSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug can only use lowercase letters, numbers, and hyphens")
    .min(2)
    .max(60),
  nameEn: z.string().trim().min(2).max(100),
  nameHi: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().min(5).max(500),
  descriptionHi: z.string().trim().min(5).max(600),
  pricingType: z.enum(["per_page", "fixed", "custom_quote", "hybrid"]),
  priceOwnContentPerPage: z.number().min(0).max(5000),
  priceResearchPerPage: z.number().min(0).max(5000),
  fixedPrice: z.number().min(0).max(50000).nullable().optional(),
  minimumPages: z.number().int().min(1).max(200),
  minOrderPrice: z.number().min(0).max(50000).nullable().optional(),
  turnaroundEn: z.string().trim().min(2).max(60),
  turnaroundHi: z.string().trim().min(2).max(80),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
});

export const packageSchema = z.object({
  serviceId: z.string().trim().min(1),
  nameEn: z.string().trim().min(2).max(100),
  nameHi: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().max(300).optional().default(""),
  descriptionHi: z.string().trim().max(350).optional().default(""),
  includedPages: z.number().int().min(1).max(500),
  contentOption: z.enum(["own_content", "research_support"]),
  fixedPrice: z.number().positive().max(100000),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
});

export const locationSchema = z.object({
  nameEn: z.string().trim().min(2).max(100),
  nameHi: z.string().trim().min(2).max(120),
  descriptionEn: z.string().trim().max(250).optional().default(""),
  descriptionHi: z.string().trim().max(300).optional().default(""),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
});

export const settingsSchema = z.object({
  businessName: z.string().trim().min(2).max(60),
  taglineEn: z.string().trim().min(5).max(180),
  taglineHi: z.string().trim().min(5).max(200),
  upiId: z.string().trim().min(3).max(80),
  upiMerchantName: z.string().trim().min(2).max(80),
  whatsappNumber: z.string().trim().regex(/^\d{10,15}$/, "Include country code e.g. 919876543210"),
  contactEmail: z.string().trim().email().max(120),
  campusName: z.string().trim().min(2).max(120),
  operatingHoursEn: z.string().trim().min(2).max(120),
  operatingHoursHi: z.string().trim().min(2).max(140),
  minimumOrderAmount: z.number().min(0).max(50000),
  cashAdvancePercent: z.number().int().min(10).max(100),
  materialsIncludedNoteEn: z.string().trim().min(5).max(400),
  materialsIncludedNoteHi: z.string().trim().min(5).max(450),
  cancellationPolicyEn: z.string().trim().min(10).max(1200),
  cancellationPolicyHi: z.string().trim().min(10).max(1400),
});

export const expenseSchema = z.object({
  category: z.enum(["Paper", "Pens & Ink", "Printing", "Files & Covers", "Delivery", "Marketing", "Other"]),
  description: z.string().trim().min(2).max(200),
  amount: z.number().positive().max(500000),
  expenseDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// File upload security validation (including magic-byte sniffing)
const ASSIGNMENT_MIMES = new Map<string, string[]>([
  ["application/pdf", [".pdf"]],
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]],
  ["image/webp", [".webp"]],
]);

const PROOF_MIMES = new Map<string, string[]>([
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]],
  ["image/webp", [".webp"]],
]);

export function verifyFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function validateUploadedFile(
  file: File,
  buffer: Buffer,
  purpose: "assignment_input" | "payment_proof"
): { ok: true; safeMime: string; safeExt: string } | { ok: false; error: string } {
  const maxBytes = purpose === "payment_proof" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size <= 0) return { ok: false, error: "Uploaded file is empty." };
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File "${file.name}" exceeds the ${maxBytes / (1024 * 1024)} MB limit.`,
    };
  }

  const allowedMap = purpose === "payment_proof" ? PROOF_MIMES : ASSIGNMENT_MIMES;
  const allowedExts = allowedMap.get(file.type);
  if (!allowedExts) {
    return {
      ok: false,
      error:
        purpose === "payment_proof"
          ? "Payment screenshot must be JPG, PNG, or WebP."
          : "Only PDF, JPG, PNG, or WebP files are allowed.",
    };
  }

  const lowerName = file.name.toLowerCase();
  const matchedExt = allowedExts.find((ext) => lowerName.endsWith(ext));
  if (!matchedExt) {
    return { ok: false, error: `File extension does not match type (${file.type}).` };
  }

  if (!verifyFileMagicBytes(buffer, file.type)) {
    return {
      ok: false,
      error: `File "${file.name}" failed security content check. Please upload a genuine PDF or image.`,
    };
  }

  return { ok: true, safeMime: file.type, safeExt: matchedExt };
}
