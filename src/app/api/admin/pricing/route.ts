import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  createLocation,
  createPackage,
  createService,
  deleteLocation,
  deletePackage,
  deleteService,
  getSettings,
  listLocations,
  listPackages,
  listServices,
  updateLocation,
  updatePackage,
  updateService,
  updateSettings,
} from "@/lib/db";
import { locationSchema, packageSchema, serviceSchema, settingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const [settings, services, packages, locations] = await Promise.all([
      getSettings(),
      listServices(false),
      listPackages(false),
      listLocations(false),
    ]);

    return NextResponse.json({
      settings,
      services,
      packages,
      locations,
    });
  } catch (err) {
    console.error("GET /api/admin/pricing error:", err);
    return NextResponse.json({ error: "Failed to load pricing settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const body = await req.json();
    const entity = body?.entity;

    if (entity === "service") {
      const parsed = serviceSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid service" },
          { status: 400 }
        );
      }
      const created = await createService({
        ...parsed.data,
        fixedPrice: parsed.data.fixedPrice ?? null,
        minOrderPrice: parsed.data.minOrderPrice ?? null,
      });
      return NextResponse.json({ service: created }, { status: 201 });
    }

    if (entity === "package") {
      const parsed = packageSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid package" },
          { status: 400 }
        );
      }
      const created = await createPackage(parsed.data);
      return NextResponse.json({ package: created }, { status: 201 });
    }

    if (entity === "location") {
      const parsed = locationSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid location" },
          { status: 400 }
        );
      }
      const created = await createLocation(parsed.data);
      return NextResponse.json({ location: created }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown entity type" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/admin/pricing error:", err);
    return NextResponse.json({ error: "Failed to create item" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const body = await req.json();
    const entity = body?.entity;
    const id = String(body?.id ?? "");

    if (entity === "settings") {
      const parsed = settingsSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid settings" },
          { status: 400 }
        );
      }
      const updated = await updateSettings(parsed.data);
      return NextResponse.json({ settings: updated });
    }

    if (entity === "service") {
      const parsed = serviceSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid service" },
          { status: 400 }
        );
      }
      const updated = await updateService(id, {
        ...parsed.data,
        fixedPrice: parsed.data.fixedPrice ?? null,
        minOrderPrice: parsed.data.minOrderPrice ?? null,
      });
      if (!updated) return NextResponse.json({ error: "Service not found" }, { status: 404 });
      return NextResponse.json({ service: updated });
    }

    if (entity === "package") {
      const parsed = packageSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid package" },
          { status: 400 }
        );
      }
      const updated = await updatePackage(id, parsed.data);
      if (!updated) return NextResponse.json({ error: "Package not found" }, { status: 404 });
      return NextResponse.json({ package: updated });
    }

    if (entity === "location") {
      const parsed = locationSchema.safeParse(body.data);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid location" },
          { status: 400 }
        );
      }
      const updated = await updateLocation(id, parsed.data);
      if (!updated) return NextResponse.json({ error: "Location not found" }, { status: 404 });
      return NextResponse.json({ location: updated });
    }

    return NextResponse.json({ error: "Unknown entity type" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/admin/pricing error:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const entity = req.nextUrl.searchParams.get("entity");
    const id = req.nextUrl.searchParams.get("id") ?? "";

    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    if (entity === "service") {
      const res = await deleteService(id);
      if (!res.ok) {
        return NextResponse.json(
          { error: res.error || "Cannot delete service" },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true });
    }
    if (entity === "package") {
      return NextResponse.json({ ok: await deletePackage(id) });
    }
    if (entity === "location") {
      return NextResponse.json({ ok: await deleteLocation(id) });
    }

    return NextResponse.json({ error: "Unknown entity type" }, { status: 400 });
  } catch (err) {
    console.error("DELETE /api/admin/pricing error:", err);
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
