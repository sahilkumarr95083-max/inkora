import * as supabaseDb from "./db-supabase";
import { isProductionRuntime, isSupabaseMode } from "./security";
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

type DbBackend = typeof supabaseDb;

async function getBackend(): Promise<DbBackend> {
  if (isSupabaseMode()) {
    return supabaseDb;
  }

  if (isProductionRuntime() && process.env.INKORA_ALLOW_LOCAL_SQLITE !== "true") {
    throw new Error(
      "Supabase environment variables are missing in production. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and SESSION_SECRET in Vercel Environment Variables."
    );
  }

  // Local development only: dynamically load SQLite backend when Supabase vars are blank
  return import("./db-sqlite");
}

export async function countAdminUsers(): Promise<number> {
  return (await getBackend()).countAdminUsers();
}

export async function emailExists(email: string): Promise<boolean> {
  return (await getBackend()).emailExists(email);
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
  return (await getBackend()).createUser(params);
}

export async function getUserById(id: string): Promise<UserProfile | null> {
  return (await getBackend()).getUserById(id);
}

export async function verifyUserCredentials(
  email: string,
  password: string
): Promise<UserProfile | null> {
  return (await getBackend()).verifyUserCredentials(email, password);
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
  return (await getBackend()).updateUserProfile(id, data);
}

export async function updateUserPassword(id: string, newPassword: string): Promise<void> {
  return (await getBackend()).updateUserPassword(id, newPassword);
}

export async function listCustomers(): Promise<
  Array<UserProfile & { orderCount: number; totalSpent: number }>
> {
  return (await getBackend()).listCustomers();
}

export async function createSessionForUser(userId: string, ttlDays = 7): Promise<string> {
  return (await getBackend()).createSessionForUser(userId, ttlDays);
}

export async function getUserBySessionToken(token: string): Promise<UserProfile | null> {
  return (await getBackend()).getUserBySessionToken(token);
}

export async function deleteSession(token: string): Promise<void> {
  return (await getBackend()).deleteSession(token);
}

export async function getSettings(): Promise<BusinessSettings> {
  return (await getBackend()).getSettings();
}

export async function updateSettings(
  data: Omit<BusinessSettings, "id" | "upiAdvancePercent" | "updatedAt">
): Promise<BusinessSettings> {
  return (await getBackend()).updateSettings(data);
}

export async function listLocations(activeOnly = false): Promise<PickupLocation[]> {
  return (await getBackend()).listLocations(activeOnly);
}

export async function getLocationById(id: string): Promise<PickupLocation | null> {
  return (await getBackend()).getLocationById(id);
}

export async function createLocation(
  data: Omit<PickupLocation, "id" | "createdAt">
): Promise<PickupLocation> {
  return (await getBackend()).createLocation(data);
}

export async function updateLocation(
  id: string,
  data: Omit<PickupLocation, "id" | "createdAt">
): Promise<PickupLocation | null> {
  return (await getBackend()).updateLocation(id, data);
}

export async function deleteLocation(id: string): Promise<boolean> {
  return (await getBackend()).deleteLocation(id);
}

export async function listServices(activeOnly = false): Promise<ServiceItem[]> {
  return (await getBackend()).listServices(activeOnly);
}

export async function getServiceById(id: string): Promise<ServiceItem | null> {
  return (await getBackend()).getServiceById(id);
}

export async function createService(
  data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">
): Promise<ServiceItem> {
  return (await getBackend()).createService(data);
}

export async function updateService(
  id: string,
  data: Omit<ServiceItem, "id" | "createdAt" | "updatedAt">
): Promise<ServiceItem | null> {
  return (await getBackend()).updateService(id, data);
}

export async function deleteService(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  return (await getBackend()).deleteService(id);
}

export async function listPackages(activeOnly = false): Promise<PricingPackage[]> {
  return (await getBackend()).listPackages(activeOnly);
}

export async function getPackageById(id: string): Promise<PricingPackage | null> {
  return (await getBackend()).getPackageById(id);
}

export async function createPackage(
  data: Omit<PricingPackage, "id" | "createdAt">
): Promise<PricingPackage> {
  return (await getBackend()).createPackage(data);
}

export async function updatePackage(
  id: string,
  data: Omit<PricingPackage, "id" | "createdAt">
): Promise<PricingPackage | null> {
  return (await getBackend()).updatePackage(id, data);
}

export async function deletePackage(id: string): Promise<boolean> {
  return (await getBackend()).deletePackage(id);
}

export async function saveUploadedFile(
  buffer: Buffer,
  ext: string,
  mimeType: string,
  purpose: FilePurpose
): Promise<string> {
  return (await getBackend()).saveUploadedFile(buffer, ext, mimeType, purpose);
}

export async function readUploadedFile(
  storedPath: string,
  purpose?: FilePurpose
): Promise<Buffer | null> {
  return (await getBackend()).readUploadedFile(storedPath, purpose);
}

export async function deleteUploadedFiles(storedPaths: string[]): Promise<void> {
  return (await getBackend()).deleteUploadedFiles(storedPaths);
}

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
  return (await getBackend()).createOrderRecord(params);
}

export async function getOrderDetailById(orderId: string): Promise<OrderDetail | null> {
  return (await getBackend()).getOrderDetailById(orderId);
}

export async function getOrderDetailByCodeAndMobile(
  orderCode: string,
  mobile: string
): Promise<OrderDetail | null> {
  return (await getBackend()).getOrderDetailByCodeAndMobile(orderCode, mobile);
}

export async function getOrderDetailByCodeAndCustomer(
  orderCode: string,
  customerId: string
): Promise<OrderDetail | null> {
  return (await getBackend()).getOrderDetailByCodeAndCustomer(orderCode, customerId);
}

export async function listOrdersForCustomer(customerId: string): Promise<OrderRecord[]> {
  return (await getBackend()).listOrdersForCustomer(customerId);
}

export async function listAllOrders(filters?: {
  status?: string;
  search?: string;
}): Promise<OrderRecord[]> {
  return (await getBackend()).listAllOrders(filters);
}

export async function recalculateOrderPaymentTotals(orderId: string): Promise<void> {
  return (await getBackend()).recalculateOrderPaymentTotals(orderId);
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
  return (await getBackend()).updateOrderByAdmin(orderId, adminId, data);
}

export async function requestOrderCancellation(
  orderId: string,
  reason: string
): Promise<OrderDetail | null> {
  return (await getBackend()).requestOrderCancellation(orderId, reason);
}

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
  return (await getBackend()).submitCustomerPaymentProof(params);
}

export async function listAllPayments(statusFilter?: string): Promise<PaymentRecord[]> {
  return (await getBackend()).listAllPayments(statusFilter);
}

export async function adminVerifyOrRejectPayment(
  paymentId: string,
  adminId: string,
  decision: "verified" | "rejected",
  note?: string
): Promise<PaymentRecord | null> {
  return (await getBackend()).adminVerifyOrRejectPayment(
    paymentId,
    adminId,
    decision,
    note
  );
}

export async function adminRecordCashPayment(params: {
  orderId: string;
  adminId: string;
  kind: "advance" | "balance" | "full";
  amount: number;
  note?: string;
}): Promise<PaymentRecord> {
  return (await getBackend()).adminRecordCashPayment(params);
}

export async function getUploadedFileById(
  fileId: string
): Promise<
  (UploadedFileMeta & {
    orderCode: string;
    orderMobile: string;
    orderCustomerId: string | null;
  }) | null
> {
  return (await getBackend()).getUploadedFileById(fileId);
}

export async function listExpenses(): Promise<ExpenseRecord[]> {
  return (await getBackend()).listExpenses();
}

export async function createExpense(data: {
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdBy: string;
}): Promise<ExpenseRecord> {
  return (await getBackend()).createExpense(data);
}

export async function deleteExpense(id: string): Promise<boolean> {
  return (await getBackend()).deleteExpense(id);
}

export async function listApprovedReviews(): Promise<ReviewRecord[]> {
  return (await getBackend()).listApprovedReviews();
}

export async function listAllReviews(): Promise<ReviewRecord[]> {
  return (await getBackend()).listAllReviews();
}

export async function createReview(params: {
  orderId: string;
  customerId: string | null;
  customerName: string;
  rating: number;
  comment: string;
}): Promise<ReviewRecord> {
  return (await getBackend()).createReview(params);
}

export async function updateReviewStatus(
  id: string,
  status: ReviewStatus,
  adminNote = ""
): Promise<ReviewRecord | null> {
  return (await getBackend()).updateReviewStatus(id, status, adminNote);
}

export async function deleteReview(id: string): Promise<boolean> {
  return (await getBackend()).deleteReview(id);
}

export async function logNotification(params: {
  orderId: string;
  channel?: string;
  eventType: string;
  recipient: string;
  message: string;
  status?: string;
}): Promise<void> {
  return (await getBackend()).logNotification(params);
}

export async function listNotifications(limit = 50): Promise<NotificationLogRecord[]> {
  return (await getBackend()).listNotifications(limit);
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  return (await getBackend()).getAdminOverviewStats();
}
