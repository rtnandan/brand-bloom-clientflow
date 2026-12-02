import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const db = supabaseAdmin;

export async function nextInvoiceNumber() {
  const { count } = await db.from("invoices").select("id", { count: "exact", head: true });
  const year = new Date().getFullYear();
  return `INV-${year}-${String((count ?? 0) + 1).padStart(3, "0")}`;
}
