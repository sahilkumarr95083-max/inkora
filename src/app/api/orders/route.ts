import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireUser } from "@/lib/auth";
import {
  createOrderRecord,
  deleteUploadedFiles,
  getLocationById,
  getPackageById,
  getServiceById,
  getSettings,
  listOrdersForCustomer,
  saveUploadedFile,
} from "@/lib/db";
import { calculateOrderEstimate } from "@/lib/pricing";
import { addTrackingGrantCookie } from "@/lib/security";
import { buildUpiLink, generateUpiQrDataUrl } from "@/lib/upi";
import {
  createOrderSchema,
  normalizeMobile,
  validateUploadedFile,
} from "@/lib/validation";
import { buildWhatsAppLink, getOrderConfirmationMessage } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireUser();
    if ("response" in auth) return auth.response;

    const orders = await listOrdersForCustomer(auth.user.id);
    return NextResponse.json({ orders });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json({ error: "Failed to load orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const uploadedPathsToCleanup: string[] = [];

  try {
    const form = await req.formData();

    const rawPageCount = form.get("pageCount");
    const pageCountValue =
      rawPageCount != null && String(rawPageCount).trim() !== ""
        ? Number(rawPageCount)
        : null;

    const rawPackageId = form.get("packageId");
    const packageIdValue =
      rawPackageId != null && String(rawPackageId).trim() !== ""
        ? String(rawPackageId).trim()
        : null;

    const parsed = createOrderSchema.safeParse({
      serviceId: String(form.get("serviceId") ?? ""),
      packageId: packageIdValue,
      contentOption: String(form.get("contentOption") ?? ""),
      pickupLocationId: String(form.get("pickupLocationId") ?? ""),
      customerName: String(form.get("customerName") ?? ""),
      mobile: String(form.get("mobile") ?? ""),
      email: form.get("email") != null ? String(form.get("email")) : "",
      subject: String(form.get("subject") ?? ""),
      title: String(form.get("title") ?? ""),
      pageCount: pageCountValue,
      deadline: String(form.get("deadline") ?? ""),
      additionalInstructions: String(form.get("additionalInstructions") ?? ""),
      paymentMethod: String(form.get("paymentMethod") ?? ""),
      transactionRef: String(form.get("transactionRef") ?? ""),
      policyAcknowledged: form.get("policyAcknowledged") === "true",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    if (data.deadline < yesterdayIso) {
      return NextResponse.json(
        { error: "Deadline date cannot be in the past." },
        { status: 400 }
      );
    }

    const [service, location, settings] = await Promise.all([
      getServiceById(data.serviceId),
      getLocationById(data.pickupLocationId),
      getSettings(),
    ]);

    if (!service || !service.isActive) {
      return NextResponse.json(
        { error: "Selected service is not available." },
        { status: 400 }
      );
    }

    if (!location || !location.isActive) {
      return NextResponse.json(
        { error: "Selected campus pickup location is not available." },
        { status: 400 }
      );
    }

    let selectedPackage = null;
    if (data.packageId) {
      selectedPackage = await getPackageById(data.packageId);
      if (
        !selectedPackage ||
        !selectedPackage.isActive ||
        selectedPackage.serviceId !== service.id
      ) {
        return NextResponse.json(
          { error: "Selected package is not valid for this service." },
          { status: 400 }
        );
      }
    }

    const fileEntries = form
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (fileEntries.length > 5) {
      return NextResponse.json(
        { error: "You can upload a maximum of 5 assignment files per order." },
        { status: 400 }
      );
    }

    const validatedAssignmentFiles: Array<{
      originalName: string;
      buffer: Buffer;
      mimeType: string;
      ext: string;
    }> = [];

    for (const fileEntry of fileEntries) {
      const buffer = Buffer.from(await fileEntry.arrayBuffer());
      const check = validateUploadedFile(fileEntry, buffer, "assignment_input");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      validatedAssignmentFiles.push({
        originalName: fileEntry.name,
        buffer,
        mimeType: check.safeMime,
        ext: check.safeExt,
      });
    }

    let validatedProof: {
      originalName: string;
      buffer: Buffer;
      mimeType: string;
      ext: string;
    } | null = null;

    const proofEntry = form.get("paymentProof");
    if (proofEntry instanceof File && proofEntry.size > 0) {
      const buffer = Buffer.from(await proofEntry.arrayBuffer());
      const check = validateUploadedFile(proofEntry, buffer, "payment_proof");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      validatedProof = {
        originalName: proofEntry.name,
        buffer,
        mimeType: check.safeMime,
        ext: check.safeExt,
      };
    }

    const estimate = calculateOrderEstimate({
      service,
      selectedPackage,
      contentOption: data.contentOption,
      pageCount: data.pageCount,
      paymentMethod: data.paymentMethod,
      settings,
    });

    const savedAssignmentFiles: Array<{
      originalName: string;
      storedPath: string;
      mimeType: string;
      sizeBytes: number;
    }> = [];

    for (const item of validatedAssignmentFiles) {
      const storedPath = await saveUploadedFile(
        item.buffer,
        item.ext,
        item.mimeType,
        "assignment_input"
      );
      uploadedPathsToCleanup.push(storedPath);
      savedAssignmentFiles.push({
        originalName: item.originalName,
        storedPath,
        mimeType: item.mimeType,
        sizeBytes: item.buffer.length,
      });
    }

    let savedProofFile: {
      originalName: string;
      storedPath: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;

    if (validatedProof) {
      const storedPath = await saveUploadedFile(
        validatedProof.buffer,
        validatedProof.ext,
        validatedProof.mimeType,
        "payment_proof"
      );
      uploadedPathsToCleanup.push(storedPath);
      savedProofFile = {
        originalName: validatedProof.originalName,
        storedPath,
        mimeType: validatedProof.mimeType,
        sizeBytes: validatedProof.buffer.length,
      };
    }

    const normalizedMobile = normalizeMobile(data.mobile);
    const currentUser = await getCurrentUser();
    const paymentMethodLabel =
      data.paymentMethod === "cash"
        ? `Cash (${settings.cashAdvancePercent}% Advance)`
        : data.paymentMethod === "upi_link"
        ? "UPI Payment Link (100% Advance)"
        : "UPI QR Code (100% Advance)";

    const provisionalMessage = getOrderConfirmationMessage({
      orderCode: "PENDING",
      customerName: data.customerName,
      serviceName: service.nameEn,
      estimatedPrice: estimate.estimatedTotal,
      requiredAdvance: estimate.requiredAdvance,
      paymentMethodLabel,
      pickupLocation: location.nameEn,
    });

    const order = await createOrderRecord({
      customerId: currentUser?.id ?? null,
      serviceId: service.id,
      packageId: selectedPackage?.id ?? null,
      pickupLocationId: location.id,
      contentOption: data.contentOption,
      customerName: data.customerName,
      mobile: normalizedMobile,
      email: data.email && data.email.trim().length > 0 ? data.email.trim() : null,
      subject: data.subject,
      title: data.title,
      pageCount: data.pageCount,
      deadline: data.deadline,
      additionalInstructions: data.additionalInstructions,
      estimatedPrice: estimate.estimatedTotal,
      isCustomQuote: estimate.isCustomQuote,
      paymentMethod: data.paymentMethod,
      requiredAdvance: estimate.requiredAdvance,
      transactionRef: data.transactionRef,
      policyAcknowledged: data.policyAcknowledged,
      assignmentFiles: savedAssignmentFiles,
      proofFile: savedProofFile,
      initialNotificationMessage: provisionalMessage,
    });

    // Clear cleanup list once order committed
    uploadedPathsToCleanup.length = 0;

    const finalWhatsappMessage = getOrderConfirmationMessage({
      orderCode: order.orderCode,
      customerName: order.customerName,
      serviceName: service.nameEn,
      estimatedPrice: order.estimatedPrice,
      requiredAdvance: order.requiredAdvance,
      paymentMethodLabel,
      pickupLocation: location.nameEn,
    });

    const whatsappUrl = buildWhatsAppLink(settings.whatsappNumber, finalWhatsappMessage);
    const upiLink = buildUpiLink({
      upiId: settings.upiId,
      merchantName: settings.upiMerchantName,
      amount: Math.max(1, order.requiredAdvance),
      orderCode: order.orderCode,
    });
    const upiQrDataUrl = await generateUpiQrDataUrl(upiLink);

    await addTrackingGrantCookie(order.orderCode, normalizedMobile);

    const { adminNotes: _hidden, ...safeOrder } = order;
    void _hidden;

    return NextResponse.json(
      {
        order: safeOrder,
        upiLink,
        upiQrDataUrl,
        upiId: settings.upiId,
        whatsappUrl,
      },
      { status: 201 }
    );
  } catch (err) {
    if (uploadedPathsToCleanup.length > 0) {
      await deleteUploadedFiles(uploadedPathsToCleanup).catch(() => {});
    }
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      { error: "Could not place order. Please try again." },
      { status: 500 }
    );
  }
}
