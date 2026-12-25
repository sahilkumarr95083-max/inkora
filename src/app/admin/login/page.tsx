import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { countAdminUsers } from "@/lib/db";
import { AdminLoginClient } from "@/components/AdminLoginClient";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const user = await getCurrentUser();
  if (user?.role === "admin") {
    redirect("/admin");
  }
  const hasAdmin = (await countAdminUsers()) > 0;
  return <AdminLoginClient hasAdmin={hasAdmin} />;
}
