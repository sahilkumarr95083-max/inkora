"use client";

import React, { useState } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import type {
  BusinessSettings,
  ContentOption,
  PickupLocation,
  PricingPackage,
  PricingType,
  ServiceItem,
} from "@/lib/types";

export function AdminPricingTab({
  settings,
  services,
  packages,
  locations,
  onReload,
}: {
  settings: BusinessSettings;
  services: ServiceItem[];
  packages: PricingPackage[];
  locations: PickupLocation[];
  onReload: () => Promise<void>;
}) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sForm, setSForm] = useState(settings);

  // Add service form
  const [newSvc, setNewSvc] = useState({
    slug: "",
    nameEn: "",
    nameHi: "",
    descriptionEn: "",
    descriptionHi: "",
    pricingType: "hybrid" as PricingType,
    priceOwnContentPerPage: 12,
    priceResearchPerPage: 22,
    fixedPrice: "" as string | number,
    minimumPages: 4,
    minOrderPrice: 60,
    turnaroundEn: "2–3 days",
    turnaroundHi: "2–3 दिन",
  });

  // Add package form
  const [newPkg, setNewPkg] = useState({
    serviceId: services[0]?.id ?? "",
    nameEn: "",
    nameHi: "",
    descriptionEn: "",
    descriptionHi: "",
    includedPages: 10,
    contentOption: "own_content" as ContentOption,
    fixedPrice: 120,
  });

  // Add location form
  const [newLoc, setNewLoc] = useState({
    nameEn: "",
    nameHi: "",
    descriptionEn: "",
    descriptionHi: "",
  });

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice("");
    setError("");
    const res = await fetch("/api/admin/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "settings",
        data: {
          businessName: sForm.businessName,
          taglineEn: sForm.taglineEn,
          taglineHi: sForm.taglineHi,
          upiId: sForm.upiId,
          upiMerchantName: sForm.upiMerchantName,
          whatsappNumber: sForm.whatsappNumber,
          contactEmail: sForm.contactEmail,
          campusName: sForm.campusName,
          operatingHoursEn: sForm.operatingHoursEn,
          operatingHoursHi: sForm.operatingHoursHi,
          minimumOrderAmount: Number(sForm.minimumOrderAmount),
          cashAdvancePercent: Number(sForm.cashAdvancePercent),
          materialsIncludedNoteEn: sForm.materialsIncludedNoteEn,
          materialsIncludedNoteHi: sForm.materialsIncludedNoteHi,
          cancellationPolicyEn: sForm.cancellationPolicyEn,
          cancellationPolicyHi: sForm.cancellationPolicyHi,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Could not save settings");
      return;
    }
    setNotice("Business settings & minimum order rules saved.");
    await onReload();
  };

  const quickUpdateServicePrice = async (
    svc: ServiceItem,
    patch: Partial<ServiceItem>
  ) => {
    setError("");
    const merged = { ...svc, ...patch };
    const res = await fetch("/api/admin/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "service",
        id: svc.id,
        data: {
          slug: merged.slug,
          nameEn: merged.nameEn,
          nameHi: merged.nameHi,
          descriptionEn: merged.descriptionEn,
          descriptionHi: merged.descriptionHi,
          pricingType: merged.pricingType,
          priceOwnContentPerPage: Number(merged.priceOwnContentPerPage),
          priceResearchPerPage: Number(merged.priceResearchPerPage),
          fixedPrice: merged.fixedPrice != null ? Number(merged.fixedPrice) : null,
          minimumPages: Number(merged.minimumPages),
          minOrderPrice: merged.minOrderPrice != null ? Number(merged.minOrderPrice) : null,
          turnaroundEn: merged.turnaroundEn,
          turnaroundHi: merged.turnaroundHi,
          isActive: merged.isActive,
          sortOrder: merged.sortOrder,
        },
      }),
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || "Update failed");
      return;
    }
    setNotice(`Updated "${svc.nameEn}".`);
    await onReload();
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "service",
        data: {
          ...newSvc,
          priceOwnContentPerPage: Number(newSvc.priceOwnContentPerPage),
          priceResearchPerPage: Number(newSvc.priceResearchPerPage),
          fixedPrice: newSvc.fixedPrice !== "" ? Number(newSvc.fixedPrice) : null,
          minimumPages: Number(newSvc.minimumPages),
          minOrderPrice: Number(newSvc.minOrderPrice),
          isActive: true,
          sortOrder: services.length + 1,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to add service");
      return;
    }
    setNotice("New service added.");
    setNewSvc({ ...newSvc, slug: "", nameEn: "", nameHi: "", descriptionEn: "", descriptionHi: "" });
    await onReload();
  };

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "package",
        data: {
          ...newPkg,
          includedPages: Number(newPkg.includedPages),
          fixedPrice: Number(newPkg.fixedPrice),
          isActive: true,
          sortOrder: packages.length + 1,
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to add package");
      return;
    }
    setNotice("Fixed package added.");
    setNewPkg({ ...newPkg, nameEn: "", nameHi: "", descriptionEn: "", descriptionHi: "" });
    await onReload();
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entity: "location",
        data: { ...newLoc, isActive: true, sortOrder: locations.length + 1 },
      }),
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error || "Failed to add location");
      return;
    }
    setNotice("Pickup location added.");
    setNewLoc({ nameEn: "", nameHi: "", descriptionEn: "", descriptionHi: "" });
    await onReload();
  };

  const handleDelete = async (entity: string, id: string) => {
    setError("");
    const res = await fetch(`/api/admin/pricing?entity=${entity}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Cannot delete item");
      return;
    }
    setNotice("Deleted.");
    await onReload();
  };

  return (
    <div className="space-y-8">
      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Business Settings */}
      <form
        onSubmit={saveSettings}
        className="rounded-3xl border border-[#E7E2D7] bg-white p-6 space-y-4"
      >
        <h2 className="font-serif text-xl font-semibold text-[#111827]">
          Business, Payment & Policy Settings
        </h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <label>
            <span className="font-semibold">Business Name</span>
            <input
              value={sForm.businessName}
              onChange={(e) => setSForm({ ...sForm, businessName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">UPI ID (for dynamic QR)</span>
            <input
              value={sForm.upiId}
              onChange={(e) => setSForm({ ...sForm, upiId: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">WhatsApp Number (with 91)</span>
            <input
              value={sForm.whatsappNumber}
              onChange={(e) => setSForm({ ...sForm, whatsappNumber: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">Minimum Order Price (₹)</span>
            <input
              type="number"
              value={sForm.minimumOrderAmount}
              onChange={(e) =>
                setSForm({ ...sForm, minimumOrderAmount: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">Cash Advance %</span>
            <input
              type="number"
              min={10}
              max={100}
              value={sForm.cashAdvancePercent}
              onChange={(e) =>
                setSForm({ ...sForm, cashAdvancePercent: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">Campus Name</span>
            <input
              value={sForm.campusName}
              onChange={(e) => setSForm({ ...sForm, campusName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <label>
            <span className="font-semibold">Cancellation Policy (English)</span>
            <textarea
              rows={3}
              value={sForm.cancellationPolicyEn}
              onChange={(e) =>
                setSForm({ ...sForm, cancellationPolicyEn: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
          <label>
            <span className="font-semibold">Cancellation Policy (Hindi)</span>
            <textarea
              rows={3}
              value={sForm.cancellationPolicyHi}
              onChange={(e) =>
                setSForm({ ...sForm, cancellationPolicyHi: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-[#D8D2C5] px-3 py-2"
            />
          </label>
        </div>
        <button
          type="submit"
          className="rounded-full bg-[#111827] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          Save Settings
        </button>
      </form>

      {/* Services Management */}
      <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 space-y-5">
        <h2 className="font-serif text-xl font-semibold text-[#111827]">
          Services & Per-Page Pricing
        </h2>
        <div className="space-y-3">
          {services.map((svc) => (
            <ServiceEditorRow
              key={svc.id}
              service={svc}
              onSave={(patch) => quickUpdateServicePrice(svc, patch)}
              onDelete={() => handleDelete("service", svc.id)}
            />
          ))}
        </div>

        <form onSubmit={handleAddService} className="rounded-2xl border border-dashed border-[#C7BFAF] bg-[#FAF8F4] p-4 space-y-3 text-xs">
          <p className="font-semibold text-[#111827] flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add New Service
          </p>
          <div className="grid gap-2 sm:grid-cols-4">
            <input required placeholder="slug (e.g. notes-copy)" value={newSvc.slug} onChange={(e) => setNewSvc({ ...newSvc, slug: e.target.value })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required placeholder="Name (EN)" value={newSvc.nameEn} onChange={(e) => setNewSvc({ ...newSvc, nameEn: e.target.value })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required placeholder="Name (HI)" value={newSvc.nameHi} onChange={(e) => setNewSvc({ ...newSvc, nameHi: e.target.value })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <select value={newSvc.pricingType} onChange={(e) => setNewSvc({ ...newSvc, pricingType: e.target.value as PricingType })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5">
              <option value="hybrid">Hybrid / Per-page</option>
              <option value="fixed">Fixed Price</option>
              <option value="custom_quote">Custom Quote</option>
            </select>
            <input required type="number" placeholder="Own/page ₹" value={newSvc.priceOwnContentPerPage} onChange={(e) => setNewSvc({ ...newSvc, priceOwnContentPerPage: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required type="number" placeholder="Research/page ₹" value={newSvc.priceResearchPerPage} onChange={(e) => setNewSvc({ ...newSvc, priceResearchPerPage: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required type="number" placeholder="Min order ₹" value={newSvc.minOrderPrice} onChange={(e) => setNewSvc({ ...newSvc, minOrderPrice: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required type="number" placeholder="Min pages" value={newSvc.minimumPages} onChange={(e) => setNewSvc({ ...newSvc, minimumPages: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input required placeholder="Description (EN)" value={newSvc.descriptionEn} onChange={(e) => setNewSvc({ ...newSvc, descriptionEn: e.target.value })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
            <input required placeholder="Description (HI)" value={newSvc.descriptionHi} onChange={(e) => setNewSvc({ ...newSvc, descriptionHi: e.target.value })} className="rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1.5" />
          </div>
          <button type="submit" className="rounded-full bg-[#1E3A8A] px-4 py-1.5 font-semibold text-white">
            Add Service
          </button>
        </form>
      </div>

      {/* Fixed Packages & Pickup Locations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#111827]">Fixed Packages</h2>
          <div className="space-y-2 text-xs">
            {packages.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#E7E2D7] bg-[#FAF8F4]/70 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#111827]">{p.nameEn} — {formatINR(p.fixedPrice)}</p>
                  <p className="text-[11px] text-[#525866]">{p.includedPages} pages • {p.contentOption}</p>
                </div>
                <button type="button" onClick={() => handleDelete("package", p.id)} className="text-rose-600 hover:text-rose-800 p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddPackage} className="space-y-2 text-xs border-t border-[#E7E2D7] pt-4">
            <select value={newPkg.serviceId} onChange={(e) => setNewPkg({ ...newPkg, serviceId: e.target.value })} className="w-full rounded-lg border border-[#D8D2C5] px-2.5 py-1.5">
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Package Name (EN)" value={newPkg.nameEn} onChange={(e) => setNewPkg({ ...newPkg, nameEn: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input required placeholder="Package Name (HI)" value={newPkg.nameHi} onChange={(e) => setNewPkg({ ...newPkg, nameHi: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input required type="number" placeholder="Included Pages" value={newPkg.includedPages} onChange={(e) => setNewPkg({ ...newPkg, includedPages: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input required type="number" placeholder="Fixed Price ₹" value={newPkg.fixedPrice} onChange={(e) => setNewPkg({ ...newPkg, fixedPrice: Number(e.target.value) })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
            </div>
            <button type="submit" className="rounded-full bg-[#111827] px-4 py-1.5 font-semibold text-white">
              Add Fixed Package
            </button>
          </form>
        </div>

        <div className="rounded-3xl border border-[#E7E2D7] bg-white p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#111827]">Campus Pickup Locations</h2>
          <div className="space-y-2 text-xs">
            {locations.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-xl border border-[#E7E2D7] bg-[#FAF8F4]/70 px-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#111827]">{l.nameEn}</p>
                  <p className="text-[11px] text-[#525866]">{l.descriptionEn}</p>
                </div>
                <button type="button" onClick={() => handleDelete("location", l.id)} className="text-rose-600 hover:text-rose-800 p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddLocation} className="space-y-2 text-xs border-t border-[#E7E2D7] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Location Name (EN)" value={newLoc.nameEn} onChange={(e) => setNewLoc({ ...newLoc, nameEn: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input required placeholder="Location Name (HI)" value={newLoc.nameHi} onChange={(e) => setNewLoc({ ...newLoc, nameHi: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input placeholder="Landmark / Note (EN)" value={newLoc.descriptionEn} onChange={(e) => setNewLoc({ ...newLoc, descriptionEn: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
              <input placeholder="Landmark / Note (HI)" value={newLoc.descriptionHi} onChange={(e) => setNewLoc({ ...newLoc, descriptionHi: e.target.value })} className="rounded-lg border border-[#D8D2C5] px-2.5 py-1.5" />
            </div>
            <button type="submit" className="rounded-full bg-[#111827] px-4 py-1.5 font-semibold text-white">
              Add Pickup Location
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function ServiceEditorRow({
  service,
  onSave,
  onDelete,
}: {
  service: ServiceItem;
  onSave: (patch: Partial<ServiceItem>) => void;
  onDelete: () => void;
}) {
  const [ownRate, setOwnRate] = useState(String(service.priceOwnContentPerPage));
  const [resRate, setResRate] = useState(String(service.priceResearchPerPage));
  const [minOrder, setMinOrder] = useState(String(service.minOrderPrice ?? 0));

  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#E7E2D7] bg-[#FAF8F4]/70 p-4 text-xs">
      <div className="min-w-[180px]">
        <p className="font-semibold text-[#111827]">{service.nameEn}</p>
        <p className="text-[11px] text-[#525866]">{service.pricingType} • min {service.minimumPages} pages</p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label>
          <span className="text-[10px] font-medium text-[#525866]">Own/page ₹</span>
          <input type="number" value={ownRate} onChange={(e) => setOwnRate(e.target.value)} className="block w-20 rounded-lg border border-[#D8D2C5] bg-white px-2 py-1" />
        </label>
        <label>
          <span className="text-[10px] font-medium text-[#525866]">Research/p ₹</span>
          <input type="number" value={resRate} onChange={(e) => setResRate(e.target.value)} className="block w-20 rounded-lg border border-[#D8D2C5] bg-white px-2 py-1" />
        </label>
        <label>
          <span className="text-[10px] font-medium text-[#525866]">Min Order ₹</span>
          <input type="number" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="block w-20 rounded-lg border border-[#D8D2C5] bg-white px-2 py-1" />
        </label>
        <button
          type="button"
          onClick={() =>
            onSave({
              priceOwnContentPerPage: Number(ownRate),
              priceResearchPerPage: Number(resRate),
              minOrderPrice: Number(minOrder),
            })
          }
          className="rounded-lg bg-[#111827] px-3 py-1.5 font-semibold text-white hover:bg-[#1E3A8A]"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
          aria-label="Delete service"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
