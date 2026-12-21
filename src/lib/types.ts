export type UserRole = "customer" | "admin";

export type OrderStatus =
  | "received"
  | "accepted"
  | "in_progress"
  | "completed"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type ContentOption = "own_content" | "research_support";
export type PaymentMethod = "upi_qr" | "upi_link" | "cash";
export type PaymentKind = "advance" | "balance" | "full" | "refund";
export type PaymentStatus = "pending" | "verified" | "rejected";
export type PricingType = "per_page" | "fixed" | "custom_quote" | "hybrid";
export type ReviewStatus = "pending" | "approved" | "rejected";
export type FilePurpose = "assignment_input" | "payment_proof" | "delivery_preview";
export type RefundStatus = "none" | "requested" | "approved" | "partial" | "rejected";
export type Lang = "en" | "hi";

export interface UserProfile {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  mobile: string | null;
  collegeDepartment: string | null;
  yearSemester: string | null;
  preferredLang: Lang;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessSettings {
  id: number;
  businessName: string;
  taglineEn: string;
  taglineHi: string;
  upiId: string;
  upiMerchantName: string;
  whatsappNumber: string;
  contactEmail: string;
  campusName: string;
  operatingHoursEn: string;
  operatingHoursHi: string;
  minimumOrderAmount: number;
  cashAdvancePercent: number;
  upiAdvancePercent: number;
  materialsIncludedNoteEn: string;
  materialsIncludedNoteHi: string;
  cancellationPolicyEn: string;
  cancellationPolicyHi: string;
  updatedAt: string;
}

export interface PickupLocation {
  id: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  pricingType: PricingType;
  priceOwnContentPerPage: number;
  priceResearchPerPage: number;
  fixedPrice: number | null;
  minimumPages: number;
  minOrderPrice: number | null;
  turnaroundEn: string;
  turnaroundHi: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PricingPackage {
  id: string;
  serviceId: string;
  nameEn: string;
  nameHi: string;
  descriptionEn: string;
  descriptionHi: string;
  includedPages: number;
  contentOption: ContentOption;
  fixedPrice: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface UploadedFileMeta {
  id: string;
  orderId: string;
  purpose: FilePurpose;
  originalName: string;
  storedPath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string | null;
  createdAt: string;
}

export interface OrderStatusHistoryItem {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  changedBy: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderCode?: string;
  customerName?: string;
  method: PaymentMethod;
  kind: PaymentKind;
  amount: number;
  transactionRef: string | null;
  proofFileId: string | null;
  proofFileName?: string | null;
  status: PaymentStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  note: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerId: string | null;
  serviceId: string;
  serviceNameEn?: string;
  serviceNameHi?: string;
  packageId: string | null;
  packageNameEn?: string | null;
  packageNameHi?: string | null;
  pickupLocationId: string | null;
  pickupLocationNameEn?: string | null;
  pickupLocationNameHi?: string | null;
  contentOption: ContentOption;
  status: OrderStatus;
  customerName: string;
  mobile: string;
  email: string | null;
  subject: string;
  title: string;
  pageCount: number | null;
  deadline: string;
  additionalInstructions: string;
  deliveryNote: string;
  estimatedPrice: number;
  finalPrice: number | null;
  priceOverrideReason: string | null;
  isCustomQuote: boolean;
  paymentMethod: PaymentMethod;
  requiredAdvance: number;
  amountPaidVerified: number;
  balanceDue: number;
  policyAcknowledged: boolean;
  cancellationReason: string | null;
  refundStatus: RefundStatus;
  refundAmount: number;
  refundNote: string | null;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetail extends OrderRecord {
  history: OrderStatusHistoryItem[];
  files: Omit<UploadedFileMeta, "storedPath">[];
  payments: PaymentRecord[];
  review: ReviewRecord | null;
}

export interface ExpenseRecord {
  id: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdBy: string | null;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  orderId: string;
  orderCode?: string;
  serviceNameEn?: string;
  serviceNameHi?: string;
  customerId: string | null;
  customerName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  adminNote: string;
  createdAt: string;
}

export interface NotificationLogRecord {
  id: string;
  orderId: string;
  orderCode?: string;
  channel: string;
  eventType: string;
  recipient: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface PublicCatalogData {
  settings: BusinessSettings;
  services: ServiceItem[];
  packages: PricingPackage[];
  locations: PickupLocation[];
  reviews: ReviewRecord[];
}

export interface AdminOverviewStats {
  totalOrders: number;
  pendingOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  pendingPaymentsAmount: number;
  pendingPaymentsCount: number;
  pendingProofsCount: number;
  totalExpenses: number;
  totalRefunds: number;
  netProfit: number;
  totalCustomers: number;
  pendingReviewsCount: number;
  monthlyStats: Array<{
    month: string;
    revenue: number;
    expenses: number;
    orders: number;
  }>;
  expenseByCategory: Array<{
    category: string;
    total: number;
  }>;
}
