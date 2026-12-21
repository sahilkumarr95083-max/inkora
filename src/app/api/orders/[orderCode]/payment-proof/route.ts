import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getOrderDetailByCodeAndMobile,
  saveUploadedFileToDisk,
  submitCustomerPaymentProof,
} from "@/lib/db";
import { getTrackingGrantFromCookie } from "@/lib/security";
import { validateUploadedFile } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  try {
    const { orderCode } = await context.params;
    const code = orderCode.toUpperCase();

    const grant = await getTrackingGrantFromCookie();
    const user = await getCurrentUser();

    let order = null;
    if (grant && grant.orderCode === code) {
      order = getOrderDetailByCodeAndMobile(code, grant.mobile);
    }
    if (!order && user?.role === "customer" && user.mobile) {
      const candidate = getOrderDetailByCodeAndMobile(code, user.mobile);
      if (candidate && candidate.customerId === user.id) {
        order = candidate;
      }
    }

    if (!order) {
      return NextResponse.json(
        { error: "Please track and verify your order first before uploading payment proof." },
        { status: 403 }
      );
    }

    const form = await req.formData();
    const amountRaw = Number(form.get("amount") ?? 0);
    const transactionRef = String(form.get("transactionRef") ?? "").trim().slice(0, 80);
    const methodRaw = String(form.get("method") ?? order.paymentMethod);
    const method =
      methodRaw === "cash" || methodRaw === "upi_link" || methodRaw === "upi_qr"
        ? methodRaw
        : order.paymentMethod;
    const kind =
      order.amountPaidVerified > 0
        ? "balance"
        : order.paymentMethod === "cash"
        ? "advance"
        : "full";

    if (!Number.isFinite(amountRaw) || amountRaw <= 0 || amountRaw > 100000) {
      return NextResponse.json({ error: "Enter a valid payment amount." }, { status: 400 });
    }

    const fileEntry = form.get("proof");
    let proofFile = null;
    if (fileEntry instanceof File && fileEntry.size > 0) {
      const buf = Buffer.from(await fileEntry.arrayBuffer());
      const check = validateUploadedFile(fileEntry, buf, "payment_proof");
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      const storedPath = saveUploadedFileToDisk(buf, check.safeExt);
      proofFile = {
        originalName: fileEntry.name,
        storedPath,
        mimeType: check.safeMime,
        sizeBytes: buf.length,
      };
    }

    if (!proofFile && !transactionRef) {
      return NextResponse.json(
        { error: "Please upload a payment screenshot or enter a UPI Transaction ID / UTR." },
        { status: 400 }
      );
    }

    const payment = submitCustomerPaymentProof({
      orderId: order.id,
      method,
      kind,
      amount: amountRaw,
      transactionRef,
      proofFile,
      uploadedBy: user?.id ?? null,
    });

    return NextResponse.json({
      payment,
      message: "Payment proof submitted. Admin will verify it manually.",
    });
  } catch (err) {
    console.error("POST payment-proof error:", err);
    return NextResponse.json({ error: "Could not upload payment proof." }, { status: 500 });
  }
}
