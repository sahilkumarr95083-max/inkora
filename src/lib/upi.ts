import QRCode from "qrcode";

export function buildUpiLink(params: {
  upiId: string;
  merchantName: string;
  amount: number;
  orderCode?: string;
  note?: string;
}): string {
  const cleanAmount = Math.max(1, Math.round(params.amount * 100) / 100).toFixed(2);
  const tn = params.note || (params.orderCode ? `Inkora Order ${params.orderCode}` : "Inkora Academic Support");
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.merchantName.trim(),
    am: cleanAmount,
    cu: "INR",
    tn,
  });
  return `upi://pay?${query.toString().replace(/%40/g, "@")}`;
}

export async function generateUpiQrDataUrl(upiLink: string): Promise<string> {
  return QRCode.toDataURL(upiLink, {
    width: 300,
    margin: 2,
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
    errorCorrectionLevel: "M",
  });
}
