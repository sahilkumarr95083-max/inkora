import type { Lang, OrderStatus } from "./types";

/**
 * WhatsApp Integration Layer
 * Currently uses Click-to-Chat (`https://wa.me/...`) so it works on a ₹0 budget
 * with zero paid API keys. When you later upgrade to WhatsApp Business API
 * (Meta Cloud API / Twilio / Gupshup), replace or extend `sendWhatsAppNotification`.
 */

export function sanitizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppLink(phoneNumber: string, message: string): string {
  const clean = sanitizeWhatsAppNumber(phoneNumber);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

const STATUS_LABELS_EN: Record<OrderStatus, string> = {
  received: "Received",
  accepted: "Accepted",
  in_progress: "In Progress",
  completed: "Completed",
  out_for_delivery: "Out for Campus Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_LABELS_HI: Record<OrderStatus, string> = {
  received: "प्राप्त हुआ",
  accepted: "स्वीकृत",
  in_progress: "कार्य प्रगति पर",
  completed: "पूर्ण",
  out_for_delivery: "कैंपस डिलीवरी के लिए निकला",
  delivered: "डिलीवर किया गया",
  cancelled: "रद्द",
};

export function getCustomerEnquiryMessage(params: {
  orderCode?: string;
  serviceName?: string;
  lang?: Lang;
}): string {
  const { orderCode, serviceName, lang = "en" } = params;
  if (lang === "hi") {
    if (orderCode) {
      return `नमस्ते Inkora! मुझे अपने ऑर्डर ${orderCode} के बारे में जानकारी चाहिए।`;
    }
    if (serviceName) {
      return `नमस्ते Inkora! मुझे "${serviceName}" सेवा के बारे में पूछताछ करनी है।`;
    }
    return "नमस्ते Inkora! मुझे हस्तलिखित असाइनमेंट/प्रैक्टिकल/प्रोजेक्ट फ़ाइल के बारे में जानकारी चाहिए।";
  }

  if (orderCode) {
    return `Hello Inkora! I have an enquiry regarding my order ${orderCode}.`;
  }
  if (serviceName) {
    return `Hello Inkora! I would like to enquire about your "${serviceName}" service.`;
  }
  return "Hello Inkora! I would like to enquire about handwritten academic support on campus.";
}

export function getOrderConfirmationMessage(params: {
  orderCode: string;
  customerName: string;
  serviceName: string;
  estimatedPrice: number;
  requiredAdvance: number;
  paymentMethodLabel: string;
  pickupLocation: string;
}): string {
  return [
    `Hello Inkora, I just placed an order.`,
    `Order ID: ${params.orderCode}`,
    `Name: ${params.customerName}`,
    `Service: ${params.serviceName}`,
    `Estimated Price: ₹${params.estimatedPrice} (subject to admin review)`,
    `Payment Mode: ${params.paymentMethodLabel} (Advance due: ₹${params.requiredAdvance})`,
    `Campus Pickup: ${params.pickupLocation}`,
  ].join("\n");
}

export function getAdminStatusMessage(params: {
  orderCode: string;
  customerName: string;
  status: OrderStatus;
  balanceDue: number;
  pickupLocation?: string;
  note?: string;
  lang?: Lang;
}): string {
  const statusLabel =
    params.lang === "hi"
      ? STATUS_LABELS_HI[params.status]
      : STATUS_LABELS_EN[params.status];

  const lines = [
    `Hello ${params.customerName},`,
    `Update from *Inkora* regarding Order *${params.orderCode}*:`,
    `Status: *${statusLabel}*`,
  ];

  if (params.pickupLocation && (params.status === "completed" || params.status === "out_for_delivery")) {
    lines.push(`Campus Pickup Location: ${params.pickupLocation}`);
  }
  if (params.balanceDue > 0 && params.status !== "cancelled") {
    lines.push(`Remaining Balance: ₹${params.balanceDue}`);
  }
  if (params.note) {
    lines.push(`Note: ${params.note}`);
  }
  lines.push(`Track your order anytime with your Order ID & registered mobile number.`);
  return lines.join("\n");
}

export interface WhatsAppProviderResult {
  mode: "click_to_chat" | "cloud_api";
  sentAutomatically: boolean;
  clickToChatUrl: string;
}

/**
 * Architecture hook for future WhatsApp Business API integration.
 * Returns Click-to-Chat link today (honest, zero cost, manual send).
 */
export async function prepareWhatsAppNotification(
  recipientPhone: string,
  message: string
): Promise<WhatsAppProviderResult> {
  return {
    mode: "click_to_chat",
    sentAutomatically: false,
    clickToChatUrl: buildWhatsAppLink(recipientPhone, message),
  };
}
