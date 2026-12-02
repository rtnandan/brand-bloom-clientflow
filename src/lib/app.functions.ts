import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getAdminSession, isAdmin, passwordMatches, requireAdmin } from "./gate.server";
import { db, nextInvoiceNumber } from "./data.server";
import type { InvoiceItem } from "./money";

const clientSchema = z.object({
  name: z.string().trim().min(1).max(200),
  designation: z.string().trim().max(200),
  purpose: z.string().trim().max(3000),
  vision: z.string().trim().max(3000),
  access_links: z.string().trim().max(3000),
  phone: z.string().trim().max(40),
  email: z.string().trim().max(200),
  deliverables: z.string().trim().max(3000),
});

export const submitOnboarding = createServerFn({ method: "POST" })
  .inputValidator((d) => clientSchema.parse(d))
  .handler(async ({ data }) => {
    const { error } = await db.from("clients").insert(data);
    if (error) throw new Error("Could not save your details");
    return { ok: true };
  });

export const login = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (!passwordMatches(data.password)) return { ok: false };
    const s = await getAdminSession();
    await s.update({ admin: true });
    return { ok: true };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const s = await getAdminSession();
  await s.clear();
  return { ok: true };
});

export const checkAdmin = createServerFn({ method: "GET" }).handler(async () => ({ admin: await isAdmin() }));

export const getDashboard = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const [clients, invoices, settings] = await Promise.all([
    db.from("clients").select("*").order("created_at", { ascending: false }),
    db.from("invoices").select("*").order("created_at", { ascending: false }),
    db.from("settings").select("*").eq("id", 1).single(),
  ]);
  if (clients.error || invoices.error || settings.error) throw new Error("Could not load data");
  return {
    clients: clients.data,
    invoices: invoices.data.map((i) => ({ ...i, items: i.items as unknown as InvoiceItem[] })),
    settings: settings.data,
  };
});

export const createInvoice = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        client_id: z.string().uuid(),
        items: z.array(z.object({ description: z.string().trim().min(1).max(300), amount: z.number().int().min(0) })).min(1).max(50),
        due_date: z.string().max(20).nullable(),
        notes: z.string().max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const total = data.items.reduce((s, i) => s + i.amount, 0);
    const number = await nextInvoiceNumber();
    const { data: row, error } = await db
      .from("invoices")
      .insert({ client_id: data.client_id, items: data.items, total_paise: total, due_date: data.due_date || null, notes: data.notes, number })
      .select("id")
      .single();
    if (error) throw new Error("Could not create invoice");
    return { id: row.id };
  });

export const recordPayment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), paid_paise: z.number().int().min(0) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { error } = await db.from("invoices").update({ paid_paise: data.paid_paise }).eq("id", data.id);
    if (error) throw new Error("Could not update payment");
    return { ok: true };
  });

export const deleteRecord = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ table: z.enum(["clients", "invoices"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { error } = await db.from(data.table).delete().eq("id", data.id);
    if (error) throw new Error("Could not delete");
    return { ok: true };
  });

export const saveSettings = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        business_name: z.string().max(200),
        business_email: z.string().max(200),
        business_phone: z.string().max(40),
        account_name: z.string().max(200),
        account_number: z.string().max(40),
        ifsc: z.string().max(20),
        bank_name: z.string().max(200),
        upi_id: z.string().max(100),
        qr_data_url: z.string().max(1_500_000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const { error } = await db.from("settings").update(data).eq("id", 1);
    if (error) throw new Error("Could not save settings");
    return { ok: true };
  });

export const getPublicInvoice = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { data: inv } = await db.from("invoices").select("*").eq("id", data.id).maybeSingle();
    if (!inv) return null;
    const [{ data: client }, { data: settings }] = await Promise.all([
      db.from("clients").select("name, designation, email, phone").eq("id", inv.client_id).single(),
      db.from("settings").select("*").eq("id", 1).single(),
    ]);
    return { invoice: { ...inv, items: inv.items as unknown as InvoiceItem[] }, client, settings };
  });
