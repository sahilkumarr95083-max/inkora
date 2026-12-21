import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createOrderRecord,
  getPackageById,
  getServiceById,
  getSettings,
  listLocations,
  listOrdersForCustomer,
  saveUploadedFileToDisk,
} from "@/lib/db";
import { calculateOrderEstimate } from "@/lib/pricing";
import { addTrackingGrantCookie } from "@/lib/security";
import { buildUpiLink, generateUpiQrDataUrl } from "@/lib/upi";
import { createOrderSchema, normalizeMobile, validateUploadedFile } from "@/lib/validation";
import { buildWhatsAppLink, getOrderConfirmationMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const orders = listOrdersForCustomer(user.id);
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawPayload: Record<string, unknown> = {};
    const assignmentRawFiles: File[] = [];
    let proofRawFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const pageCountRaw = form.get("pageCount");
      const parsedPages =
        pageCountRaw && String(pageCountRaw).trim() !== ""
          ? Number(String(pageCountRaw).trim())
          : null;

      rawPayload = {
        serviceId: String(form.get("serviceId") ?? ""),
        packageId: form.get("packageId") ? String(form.get("packageId")) : null,
        contentOption: String(form.get("contentOption") ?? "own_content"),
        pickupLocationId: String(form.get("pickupLocationId") ?? ""),
        customerName: String(form.get("customerName") ?? ""),
        mobile: String(form.get("mobile") ?? ""),
        email: String(form.get("email") ?? ""),
        subject: String(form.get("subject") ?? ""),
        title: String(form.get("title") ?? ""),
        pageCount: Number.isFinite(parsedPages) ? parsedPages : null,
        deadline: String(form.get("deadline") ?? ""),
        additionalInstructions: String(form.get("additionalInstructions") ?? ""),
        paymentMethod: String(form.get("paymentMethod") ?? "upi_qr"),
        transactionRef: String(form.get("transactionRef") ?? ""),
        policyAcknowledged: String(form.get("policyAcknowledged") ?? "") === "true",
      };

      const uploadedInputs = form.getAll("files");
      for (const entry of uploadedInputs) {
        if (entry instanceof File && entry.size > 0) {
          assignmentRawFiles.push(entry);
        }
      }
      if (assignmentRawFiles.length > 5) {
        return NextResponse.json(
          { error: "You can upload up to 5 assignment files per order." },
          { status: 400 }
        );
      }

      const proofEntry = form.get("paymentProof");
      if (proofEntry instanceof File && proofEntry.size > 0) {
        proofRawFile = proofEntry;
      }
    } else {
      rawPayload = (await req.json()) as Record<string, unknown>;
    }

    const parsed = createOrderSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid order details",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const settings = getSettings();
    const service = getServiceById(data.serviceId);
    if (!service || !service.isActive) {
      return NextResponse.json({ error: "Selected service is unavailable." }, { status: 400 });
    }

    const locations = listLocations(true);
    const pickup = locations.find((l) => l.id === data.pickupLocationId);
    if (!pickup) {
      return NextResponse.json(
        { error: "Please select an active campus pickup location." },
        { status: 400 }
      );
    }

    const selectedPackage = data.packageId ? getPackageById(data.packageId) : null;
    if (
      data.packageId &&
      (!selectedPackage || !selectedPackage.isActive || selectedPackage.serviceId !== service.id)
    ) {
      return NextResponse.json({ error: "Selected package is invalid." }, { status: 400 });
    }

    // Validate deadline is not in the past
    const todayStr = new Date().toISOString().slice(0, 10);
    if (data.deadline < todayStr) {
      return NextResponse.json(
        { error: "Deadline date cannot be in the past." },
        { status: 400 }
      );
    }

    // Server-side authoritative pricing (NEVER trust client price!)
    const estimate = calculateOrderEstimate({
      service,
      selectedPackage,
      contentOption: data.contentOption,
      pageCount: data.pageCount,
      paymentMethod: data.paymentMethod,
      settings,
    });

    // Validate & save uploaded files securely
    const savedAssignmentFiles: Array<{
      originalName: string;
      storedPath: string;
      mimeType: string;
      sizeBytes: number;
    }> = [];

    for (const file of assignmentRawFiles) {
      const buf = Buffer.from(await file.arrayBuffer());
      const check = validateUploadedFile(file, buf, "assignment_input");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const storedPath = saveUploadedFileToDisk(buf, check.safeExt);
      savedAssignmentFiles.push({
        originalName: file.name,
        storedPath,
        mimeType: check.safeMime,
        sizeBytes: buf.length,
      });
    }

    let savedProofFile: {
      originalName: string;
      storedPath: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;
    if (proofRawFile) {
      const buf = Buffer.from(await proofRawFile.arrayBuffer());
      const check = validateUploadedFile(proofRawFile, buf, "payment_proof");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const storedPath = saveUploadedFileToDisk(buf, check.safeExt);
      savedProofFile = {
        originalName: proofRawFile.name,
        storedPath,
        mimeType: check.safeMime,
        sizeBytes: buf.length,
      };
    }

    const mobile = normalizeMobile(data.mobile);
    const user = await getCurrentUser();

    const paymentMethodLabel =
      data.paymentMethod === "cash"
        ? `Cash (${settings.cashAdvancePercent}% advance)`
        : data.paymentMethod === "upi_qr"
        ? "UPI QR (100% advance)"
        : "UPI Link (100% advance)";

    const previewMsg = getOrderConfirmationMessage({
      orderCode: "PENDING",
      customerName: data.customerName,
      serviceName: service.nameEn,
      estimatedPrice: estimate.estimatedTotal,
      requiredAdvance: estimate.requiredAdvance,
      paymentMethodLabel,
      pickupLocation: pickup.nameEn,
    });

    const order = createOrderRecord({
      customerId: user?.role === "customer" ? user.id : null,
      serviceId: service.id,
      packageId: selectedPackage?.id ?? null,
      pickupLocationId: pickup.id,
      contentOption: data.contentOption,
      customerName: data.customerName,
      mobile,
      email: data.email || user?.email || null,
      subject: data.subject,
      title: data.title,
      pageCount: estimate.effectivePages,
      deadline: data.deadline,
      additionalInstructions: data.additionalInstructions,
      estimatedPrice: estimate.estimatedTotal,
      isCustomQuote: estimate.isCustomQuote,
      paymentMethod: data.paymentMethod,
      requiredAdvance: estimate.requiredAdvance,
      transactionRef: data.transactionRef,
      policyAcknowledged: true,
      assignmentFiles: savedAssignmentFiles,
      proofFile: savedProofFile,
      initialNotificationMessage: previewMsg,
    });

    // Grant temporary secure tracking cookie for the order creator
    await addTrackingGrantCookie(order.orderCode, mobile);

    // Build exact UPI QR + link + WhatsApp confirmation message with real Order ID
    const upiLink = buildUpiLink({
      upiId: settings.upiId,
      merchantName: settings.upiMerchantName,
      amount: order.requiredAdvance,
      orderCode: order.orderCode,
    });
    const upiQrDataUrl = await generateUpiQrDataUrl(upiLink);

    const whatsappMessage = getOrderConfirmationMessage({
      orderCode: order.orderCode,
      customerName: order.customerName,
      serviceName: service.nameEn,
      estimatedPrice: order.estimatedPrice,
      requiredAdvance: order.requiredAdvance,
      paymentMethodLabel,
      pickupLocation: pickup.nameEn,
    });
    const whatsappUrl = buildWhatsAppLink(settings.whatsappNumber, whatsappMessage);

    return NextResponse.json(
      {
        order,
        upiLink,
        upiQrDataUrl,
        upiId: settings.upiId,
        whatsappUrl,
        whatsappMessage,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Could not submit order. Please try again." },
      { status: 500 }
    );
  }
}
