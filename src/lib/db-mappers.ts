import type {
  BusinessSettings,
  ContentOption,
  ExpenseRecord,
  FilePurpose,
  Lang,
  NotificationLogRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryItem,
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

export type DbRow = Record<string, unknown>;

function asRecord(value: unknown): DbRow | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as DbRow;
  }
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object") {
    return value[0] as DbRow;
  }
  return null;
}

export function mapUser(r: DbRow): UserProfile {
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

export function mapSettings(r: DbRow): BusinessSettings {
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

export function mapLocation(r: DbRow): PickupLocation {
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

export function mapService(r: DbRow): ServiceItem {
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

export function mapPackage(r: DbRow): PricingPackage {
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

export function mapOrder(r: DbRow): OrderRecord {
  const svc = asRecord(r.services);
  const pkg = asRecord(r.pricing_packages);
  const loc = asRecord(r.pickup_locations);

  const serviceNameEn = r.service_name_en ?? svc?.name_en;
  const serviceNameHi = r.service_name_hi ?? svc?.name_hi;
  const packageNameEn = r.package_name_en ?? pkg?.name_en;
  const packageNameHi = r.package_name_hi ?? pkg?.name_hi;
  const pickupLocationNameEn = r.pickup_location_name_en ?? loc?.name_en;
  const pickupLocationNameHi = r.pickup_location_name_hi ?? loc?.name_hi;

  return {
    id: String(r.id),
    orderCode: String(r.order_code),
    customerId: r.customer_id ? String(r.customer_id) : null,
    serviceId: String(r.service_id),
    serviceNameEn: serviceNameEn ? String(serviceNameEn) : undefined,
    serviceNameHi: serviceNameHi ? String(serviceNameHi) : undefined,
    packageId: r.package_id ? String(r.package_id) : null,
    packageNameEn: packageNameEn ? String(packageNameEn) : null,
    packageNameHi: packageNameHi ? String(packageNameHi) : null,
    pickupLocationId: r.pickup_location_id ? String(r.pickup_location_id) : null,
    pickupLocationNameEn: pickupLocationNameEn ? String(pickupLocationNameEn) : null,
    pickupLocationNameHi: pickupLocationNameHi ? String(pickupLocationNameHi) : null,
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

export function mapOrderHistoryItem(h: DbRow): OrderStatusHistoryItem {
  return {
    id: String(h.id),
    orderId: String(h.order_id),
    status: h.status as OrderStatus,
    note: String(h.note ?? ""),
    changedBy: h.changed_by ? String(h.changed_by) : null,
    createdAt: String(h.created_at),
  };
}

export function mapPayment(r: DbRow): PaymentRecord {
  const ord = asRecord(r.orders);
  const pf = asRecord(r.uploaded_files);
  const orderCode = r.order_code ?? ord?.order_code;
  const customerName = r.customer_name ?? ord?.customer_name;
  const proofFileName = r.proof_file_name ?? pf?.original_name;

  return {
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: orderCode ? String(orderCode) : undefined,
    customerName: customerName ? String(customerName) : undefined,
    method: r.method as PaymentMethod,
    kind: r.kind as PaymentKind,
    amount: Number(r.amount),
    transactionRef: r.transaction_ref ? String(r.transaction_ref) : null,
    proofFileId: r.proof_file_id ? String(r.proof_file_id) : null,
    proofFileName: proofFileName ? String(proofFileName) : null,
    status: r.status as PaymentStatus,
    verifiedBy: r.verified_by ? String(r.verified_by) : null,
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    note: String(r.note ?? ""),
    createdAt: String(r.created_at),
  };
}

export function mapReview(r: DbRow): ReviewRecord {
  const ord = asRecord(r.orders);
  const svc = asRecord(ord?.services);
  const orderCode = r.order_code ?? ord?.order_code;
  const serviceNameEn = r.service_name_en ?? svc?.name_en;
  const serviceNameHi = r.service_name_hi ?? svc?.name_hi;

  return {
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: orderCode ? String(orderCode) : undefined,
    serviceNameEn: serviceNameEn ? String(serviceNameEn) : undefined,
    serviceNameHi: serviceNameHi ? String(serviceNameHi) : undefined,
    customerId: r.customer_id ? String(r.customer_id) : null,
    customerName: String(r.customer_name),
    rating: Number(r.rating),
    comment: String(r.comment),
    status: r.status as ReviewStatus,
    adminNote: String(r.admin_note ?? ""),
    createdAt: String(r.created_at),
  };
}

export function mapFile(r: DbRow): UploadedFileMeta {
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

export function mapExpense(r: DbRow): ExpenseRecord {
  return {
    id: String(r.id),
    category: String(r.category),
    description: String(r.description),
    amount: Number(r.amount),
    expenseDate: String(r.expense_date),
    createdBy: r.created_by ? String(r.created_by) : null,
    createdAt: String(r.created_at),
  };
}

export function mapNotification(r: DbRow): NotificationLogRecord {
  const ord = asRecord(r.orders);
  const orderCode = r.order_code ?? ord?.order_code;
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    orderCode: orderCode ? String(orderCode) : undefined,
    channel: String(r.channel),
    eventType: String(r.event_type),
    recipient: String(r.recipient),
    message: String(r.message),
    status: String(r.status),
    createdAt: String(r.created_at),
  };
}
