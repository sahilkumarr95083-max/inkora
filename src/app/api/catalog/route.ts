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
    const [settings, services, packages, locations, reviews] = await Promise.all([
      getSettings(),
      listServices(true),
      listPackages(true),
      listLocations(true),
      listApprovedReviews(),
    ]);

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
