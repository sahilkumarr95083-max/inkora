import { NextRequest, NextResponse } from "next/server";
import { resolveVerifiedCustomerOrder } from "@/lib/auth";
import {
  deleteUploadedFiles,
  saveUploadedFile,
  submitCustomerPaymentProof,
} from "@/lib/db";
import { validateUploadedFile } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderCode: string }> }
) {
  const uploadedCleanup: string[] = [];

  try {
    const { orderCode } = await context.params;
    const resolved = await resolveVerifiedCustomerOrder(orderCode);

    if (!resolved) {
      return NextResponse.json(
        { error: "Please track and verify your order first before uploading payment proof." },
        { status: 403 }
      );
    }

    const { order, user } = resolved;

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
      const storedPath = await saveUploadedFile(
        buf,
        check.safeExt,
        check.safeMime,
        "payment_proof"
      );
      uploadedCleanup.push(storedPath);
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

    const payment = await submitCustomerPaymentProof({
      orderId: order.id,
      method,
      kind,
      amount: amountRaw,
      transactionRef,
      proofFile,
      uploadedBy: user?.id ?? null,
    });

    uploadedCleanup.length = 0;

    return NextResponse.json({
      payment,
      message: "Payment proof submitted. Admin will verify it manually.",
    });
  } catch (err) {
    if (uploadedCleanup.length > 0) {
      await deleteUploadedFiles(uploadedCleanup).catch(() => {});
    }
    console.error("POST payment-proof error:", err);
    return NextResponse.json({ error: "Could not upload payment proof." }, { status: 500 });
  }
}
