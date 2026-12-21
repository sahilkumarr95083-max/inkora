import { NextResponse } from "next/server";
import {
  getSettings,
  listApprovedReviews,
  listLocations,
  listPackages,
  listServices,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = getSettings();
    const services = listServices(true);
    const packages = listPackages(true);
    const locations = listLocations(true);
    const reviews = listApprovedReviews();

    return NextResponse.json({
      settings,
      services,
      packages,
      locations,
      reviews,
    });
  } catch (err) {
    console.error("GET /api/catalog error:", err);
    return NextResponse.json({ error: "Failed to load catalog" }, { status: 500 });
  }
}
