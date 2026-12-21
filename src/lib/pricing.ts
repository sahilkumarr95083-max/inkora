import type {
  BusinessSettings,
  ContentOption,
  PaymentMethod,
  PricingPackage,
  ServiceItem,
} from "./types";

export interface PriceEstimate {
  estimatedTotal: number;
  minimumApplied: boolean;
  minimumOrderAmount: number;
  isCustomQuote: boolean;
  perPageRate: number | null;
  effectivePages: number | null;
  packageApplied: boolean;
  requiredAdvance: number;
  balanceOnDelivery: number;
  advancePercent: number;
  materialsIncluded: true;
}

export function roundINR(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function calculateOrderEstimate(params: {
  service: ServiceItem;
  selectedPackage?: PricingPackage | null;
  contentOption: ContentOption;
  pageCount: number | null;
  paymentMethod: PaymentMethod;
  settings: BusinessSettings;
}): PriceEstimate {
  const { service, selectedPackage, contentOption, pageCount, paymentMethod, settings } = params;

  const serviceMin = service.minOrderPrice ?? 0;
  const minimumOrderAmount = Math.max(settings.minimumOrderAmount, serviceMin);

  let rawTotal = 0;
  let isCustomQuote = false;
  let perPageRate: number | null = null;
  let effectivePages: number | null = pageCount;
  let packageApplied = false;

  if (selectedPackage) {
    rawTotal = selectedPackage.fixedPrice;
    effectivePages = selectedPackage.includedPages;
    packageApplied = true;
  } else if (service.pricingType === "fixed" && service.fixedPrice != null) {
    rawTotal = service.fixedPrice;
  } else if (service.pricingType === "custom_quote") {
    isCustomQuote = true;
    perPageRate =
      contentOption === "research_support"
        ? service.priceResearchPerPage
        : service.priceOwnContentPerPage;
    if (pageCount && pageCount > 0) {
      effectivePages = Math.max(pageCount, service.minimumPages);
      rawTotal = effectivePages * perPageRate;
    } else {
      effectivePages = service.minimumPages;
      rawTotal = Math.max(minimumOrderAmount, service.minimumPages * perPageRate);
    }
  } else {
    // per_page or hybrid
    perPageRate =
      contentOption === "research_support"
        ? service.priceResearchPerPage
        : service.priceOwnContentPerPage;
    if (pageCount && pageCount > 0) {
      effectivePages = Math.max(pageCount, service.minimumPages);
      rawTotal = effectivePages * perPageRate;
    } else {
      isCustomQuote = true;
      effectivePages = service.minimumPages;
      rawTotal = effectivePages * perPageRate;
    }
  }

  let estimatedTotal = roundINR(rawTotal);
  let minimumApplied = false;

  if (estimatedTotal < minimumOrderAmount) {
    estimatedTotal = roundINR(minimumOrderAmount);
    minimumApplied = true;
  }

  const advancePercent =
    paymentMethod === "cash" ? settings.cashAdvancePercent : 100;
  const requiredAdvance =
    paymentMethod === "cash"
      ? Math.ceil((estimatedTotal * advancePercent) / 100)
      : estimatedTotal;
  const balanceOnDelivery = roundINR(Math.max(0, estimatedTotal - requiredAdvance));

  return {
    estimatedTotal,
    minimumApplied,
    minimumOrderAmount,
    isCustomQuote,
    perPageRate,
    effectivePages,
    packageApplied,
    requiredAdvance,
    balanceOnDelivery,
    advancePercent,
    materialsIncluded: true,
  };
}

export function computeOrderBalances(params: {
  estimatedPrice: number;
  finalPrice: number | null;
  paymentMethod: PaymentMethod;
  cashAdvancePercent: number;
  amountPaidVerified: number;
}): { effectiveTotal: number; requiredAdvance: number; balanceDue: number } {
  const effectiveTotal = roundINR(params.finalPrice ?? params.estimatedPrice);
  const requiredAdvance =
    params.paymentMethod === "cash"
      ? Math.ceil((effectiveTotal * params.cashAdvancePercent) / 100)
      : effectiveTotal;
  const balanceDue = roundINR(Math.max(0, effectiveTotal - params.amountPaidVerified));
  return { effectiveTotal, requiredAdvance, balanceDue };
}
