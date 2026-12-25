import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const globalForSupabase = globalThis as unknown as {
  __inkoraSupabaseAdmin?: SupabaseClient;
  __inkoraSupabaseUrl?: string;
  __inkoraSupabaseServiceKey?: string;
};

export function validateSupabaseEnv(): {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!anonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missing.length > 0) {
    throw new Error(
      `Supabase configuration missing: ${missing.join(", ")}. Set these environment variables in .env.local (local) or Vercel Project Settings.`
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error(
      "Invalid NEXT_PUBLIC_SUPABASE_URL format. It must be a valid https://... Supabase project URL."
    );
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must start with https:// or http://.");
  }

  return { url, anonKey, serviceRoleKey };
}

export function getSupabaseAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  if (!url || !serviceKey) {
    validateSupabaseEnv();
  }

  if (
    !globalForSupabase.__inkoraSupabaseAdmin ||
    globalForSupabase.__inkoraSupabaseUrl !== url ||
    globalForSupabase.__inkoraSupabaseServiceKey !== serviceKey
  ) {
    globalForSupabase.__inkoraSupabaseAdmin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    globalForSupabase.__inkoraSupabaseUrl = url;
    globalForSupabase.__inkoraSupabaseServiceKey = serviceKey;
  }

  return globalForSupabase.__inkoraSupabaseAdmin;
}

/**
 * Ephemeral server-side Supabase Auth client using the public anon key for
 * password verification (signInWithPassword) without mutating shared admin client state.
 */
export function getSupabaseAuthClient(): SupabaseClient {
  const { url, anonKey } = validateSupabaseEnv();
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
