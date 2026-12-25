import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createExpense, deleteExpense, listAllOrders, listExpenses } from "@/lib/db";
import { sanitizeCsvCell } from "@/lib/security";
import { expenseSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const format = req.nextUrl.searchParams.get("format");
    const report = req.nextUrl.searchParams.get("report");

    if (format === "csv") {
      if (report === "orders") {
        const orders = await listAllOrders();
        const header = [
          "Order ID",
          "Customer",
          "Mobile",
          "Service",
          "Subject",
          "Title",
          "Status",
          "Estimated Price",
          "Final Price",
          "Paid Verified",
          "Balance Due",
          "Refund Amount",
          "Payment Method",
          "Deadline",
          "Created At",
        ]
          .map(sanitizeCsvCell)
          .join(",");
        const rows = orders.map((o) =>
          [
            o.orderCode,
            o.customerName,
            o.mobile,
            o.serviceNameEn ?? "",
            o.subject,
            o.title,
            o.status,
            o.estimatedPrice,
            o.finalPrice ?? "",
            o.amountPaidVerified,
            o.balanceDue,
            o.refundAmount,
            o.paymentMethod,
            o.deadline,
            o.createdAt,
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
        return new NextResponse([header, ...rows].join("\r\n"), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="inkora-orders-report.csv"',
          },
        });
      }

      const expenses = await listExpenses();
      const header = ["Date", "Category", "Description", "Amount (INR)"]
        .map(sanitizeCsvCell)
        .join(",");
      const rows = expenses.map((e) =>
        [e.expenseDate, e.category, e.description, e.amount].map(sanitizeCsvCell).join(",")
      );
      return new NextResponse([header, ...rows].join("\r\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="inkora-expenses-report.csv"',
        },
      });
    }

    return NextResponse.json({ expenses: await listExpenses() });
  } catch (err) {
    console.error("GET /api/admin/expenses error:", err);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const body = await req.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense" },
        { status: 400 }
      );
    }
    const expense = await createExpense({
      ...parsed.data,
      createdBy: auth.user.id,
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    console.error("POST /api/admin/expenses error:", err);
    return NextResponse.json({ error: "Failed to record expense" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if ("response" in auth) return auth.response;

    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    return NextResponse.json({ ok: await deleteExpense(id) });
  } catch (err) {
    console.error("DELETE /api/admin/expenses error:", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
