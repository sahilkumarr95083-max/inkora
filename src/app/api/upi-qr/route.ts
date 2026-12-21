import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/db";
import { buildUpiLink, generateUpiQrDataUrl } from "@/lib/upi";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const amountRaw = Number(req.nextUrl.searchParams.get("amount") ?? 0);
  const note = req.nextUrl.searchParams.get("note") ?? undefined;
  if (!Number.isFinite(amountRaw) || amountRaw <= 0 || amountRaw > 100000) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }
  const settings = getSettings();
  const upiLink = buildUpiLink({
    upiId: settings.upiId,
    merchantName: settings.upiMerchantName,
    amount: amountRaw,
    note,
  });
  const qrDataUrl = await generateUpiQrDataUrl(upiLink);
  return NextResponse.json({
    upiId: settings.upiId,
    merchantName: settings.upiMerchantName,
    upiLink,
    qrDataUrl,
  });
}
