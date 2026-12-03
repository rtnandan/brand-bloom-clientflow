import { createFileRoute, Link, redirect, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { checkAdmin, createInvoice, deleteRecord, getDashboard, logout, recordPayment, saveSettings } from "@/lib/app.functions";
import { formatINR, invoiceStatus, rupeesToPaise } from "@/lib/money";

const dashQuery = queryOptions({ queryKey: ["dashboard"], queryFn: () => getDashboard() });

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Dashboard — Studio Desk" },
      { name: "description", content: "Clients, invoices and payments." },
      { property: "og:title", content: "Dashboard — Studio Desk" },
      { property: "og:description", content: "Clients, invoices and payments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    const { admin } = await checkAdmin();
    if (!admin) throw redirect({ to: "/login" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(dashQuery),
  errorComponent: AdminError,
  notFoundComponent: () => <p className="p-8">Not found</p>,
  component: Admin,
});

function AdminError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="p-8">
      <p className="text-destructive">{error instanceof Error ? error.message : "Something went wrong"}</p>
      <Button className="mt-4" onClick={() => { router.invalidate(); reset(); }}>Try again</Button>
    </div>
  );
}

type Dash = Awaited<ReturnType<typeof getDashboard>>;

function Admin() {
  const { data } = useSuspenseQuery(dashQuery);
  const doLogout = useServerFn(logout);
  const navigate = useNavigate();
  const total = data.invoices.reduce((s, i) => s + i.total_paise, 0);
  const paid = data.invoices.reduce((s, i) => s + i.paid_paise, 0);

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-xl font-bold">Studio Desk</Link>
          <Button variant="ghost" size="sm" onClick={async () => { await doLogout(); await navigate({ to: "/login" }); }}>Log out</Button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Clients" value={String(data.clients.length)} />
          <Stat label="Invoiced" value={formatINR(total)} />
          <Stat label="Received" value={formatINR(paid)} />
          <Stat label="Outstanding" value={formatINR(total - paid)} highlight />
        </div>
        <Tabs defaultValue="payments" className="mt-8">
          <TabsList>
            <TabsTrigger value="payments">Payment tracker</TabsTrigger>
            <TabsTrigger value="clients">Clients</TabsTrigger>
            <TabsTrigger value="settings">Bank & QR</TabsTrigger>
          </TabsList>
          <TabsContent value="payments"><Payments data={data} /></TabsContent>
          <TabsContent value="clients"><Clients data={data} /></TabsContent>
          <TabsContent value="settings"><Settings settings={data.settings} /></TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-5 ${highlight ? "bg-primary text-primary-foreground" : "bg-card"}`}>
      <p className={`text-sm ${highlight ? "" : "text-muted-foreground"}`}>{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["dashboard"] });
}

function StatusBadge({ total, paid }: { total: number; paid: number }) {
  const s = invoiceStatus(total, paid);
  const cls = s === "paid" ? "bg-success text-primary-foreground" : s === "partial" ? "bg-warning text-foreground" : "bg-muted text-muted-foreground";
  return <Badge className={cls}>{s === "paid" ? "Paid" : s === "partial" ? "Partly paid" : "Pending"}</Badge>;
}

function Payments({ data }: { data: Dash }) {
  const refresh = useRefresh();
  const pay = useServerFn(recordPayment);
  const del = useServerFn(deleteRecord);
  const payM = useMutation({ mutationFn: pay, onSuccess: () => { toast.success("Payment updated"); refresh(); } });
  const delM = useMutation({ mutationFn: del, onSuccess: refresh });
  const names = new Map(data.clients.map((c) => [c.id, c.name]));

  return (
    <div className="mt-4 rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b p-4">
        <h2 className="font-display text-lg font-bold">Invoices</h2>
        <NewInvoice clients={data.clients} />
      </div>
      {data.invoices.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">No invoices yet.</p>
      ) : (
        <div className="divide-y">
          {data.invoices.map((inv) => (
            <div key={inv.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{inv.number}</span>
                  <StatusBadge total={inv.total_paise} paid={inv.paid_paise} />
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {names.get(inv.client_id) ?? "—"} · {formatINR(inv.paid_paise)} of {formatINR(inv.total_paise)} received
                  {inv.due_date ? ` · due ${inv.due_date}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <form className="flex gap-2" onSubmit={(e) => {
                  e.preventDefault();
                  const v = Number(new FormData(e.currentTarget).get("paid") ?? 0);
                  payM.mutate({ data: { id: inv.id, paid_paise: rupeesToPaise(v) } });
                }}>
                  <Input name="paid" type="number" step="0.01" min="0" defaultValue={inv.paid_paise / 100} className="w-28" aria-label="Amount received" />
                  <Button type="submit" size="sm" variant="secondary">Save</Button>
                </form>
                <Button size="sm" variant="outline" onClick={() => payM.mutate({ data: { id: inv.id, paid_paise: inv.total_paise } })}>Mark paid</Button>
                <Button size="sm" asChild><Link to="/invoice/$id" params={{ id: inv.id }}>Open</Link></Button>
                <Button size="sm" variant="ghost" onClick={() => { if (confirm("Delete this invoice?")) delM.mutate({ data: { table: "invoices", id: inv.id } }); }}>Delete</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NewInvoice({ clients }: { clients: Dash["clients"] }) {
  const refresh = useRefresh();
  const create = useServerFn(createInvoice);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([{ description: "", amount: "" }]);
  const m = useMutation({
    mutationFn: create,
    onSuccess: () => { toast.success("Invoice created"); setOpen(false); setItems([{ description: "", amount: "" }]); refresh(); },
    onError: () => toast.error("Could not create invoice"),
  });
  const total = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" disabled={clients.length === 0}>New invoice</Button></DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>New invoice</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          m.mutate({ data: {
            client_id: String(f.get("client_id")),
            due_date: String(f.get("due_date") || "") || null,
            notes: String(f.get("notes") ?? ""),
            items: items.filter((i) => i.description.trim()).map((i) => ({ description: i.description, amount: rupeesToPaise(Number(i.amount) || 0) })),
          } });
        }}>
          <div>
            <Label htmlFor="client_id">Client</Label>
            <select id="client_id" name="client_id" required className="mt-1.5 h-9 w-full rounded-md border bg-background px-3 text-sm">
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Items (₹)</Label>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                <Input placeholder="e.g. Monthly content – Instagram" value={it.description} aria-label="Item description"
                  onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, description: e.target.value } : x)))} />
                <Input type="number" step="0.01" min="0" placeholder="Amount" value={it.amount} aria-label="Item amount"
                  onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, amount: e.target.value } : x)))} />
              </div>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => setItems([...items, { description: "", amount: "" }])}>+ Add item</Button>
          </div>
          <div><Label htmlFor="due_date">Due date</Label><Input id="due_date" name="due_date" type="date" className="mt-1.5" /></div>
          <div><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" rows={2} className="mt-1.5" /></div>
          <div className="flex items-center justify-between">
            <span className="font-semibold">Total {formatINR(rupeesToPaise(total))}</span>
            <Button type="submit" disabled={m.isPending}>Create invoice</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Clients({ data }: { data: Dash }) {
  const refresh = useRefresh();
  const del = useServerFn(deleteRecord);
  const delM = useMutation({ mutationFn: del, onSuccess: refresh });
  if (data.clients.length === 0)
    return <p className="mt-4 rounded-xl border bg-card p-8 text-center text-muted-foreground">No clients yet. Share your onboarding link: <span className="font-medium text-foreground">/onboard</span></p>;
  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {data.clients.map((c) => (
        <div key={c.id} className="rounded-xl border bg-card p-5">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-display text-lg font-bold">{c.name}</h3>
              <p className="text-sm text-muted-foreground">{c.designation}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => { if (confirm("Delete this client and their invoices?")) delM.mutate({ data: { table: "clients", id: c.id } }); }}>Delete</Button>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {([["Personal email", c.email], ["Personal number", c.phone], ["Primary communication channel", c.communication_channel], ["Purpose", c.purpose], ["90-day target", c.target_90_days], ["Approval hours", c.approval_hours], ["If approval is late", c.not_approved_action], ["Posting method", c.posting_method], ["Inspired by", c.inspired_creators], ["Ideal audience", c.target_audience], ["Vision", c.vision], ["Access links", c.access_links], ["Expected deliverables", c.deliverables]] as const).map(([k, v]) =>
              v ? <div key={k}><dt className="font-medium">{k}</dt><dd className="whitespace-pre-wrap break-words text-muted-foreground">{v}</dd></div> : null)}
          </dl>
        </div>
      ))}
    </div>
  );
}

function Settings({ settings }: { settings: Dash["settings"] }) {
  const refresh = useRefresh();
  const save = useServerFn(saveSettings);
  const [qr, setQr] = useState(settings.qr_data_url);
  const m = useMutation({ mutationFn: save, onSuccess: () => { toast.success("Saved"); refresh(); }, onError: () => toast.error("Could not save") });
  const f = [
    ["business_name", "Business name"], ["business_email", "Business email"], ["business_phone", "Business phone"],
    ["account_name", "Account holder name"], ["bank_name", "Bank name"], ["account_number", "Account number"],
    ["ifsc", "IFSC code"], ["upi_id", "UPI ID"],
  ] as const;
  return (
    <form className="mt-4 grid gap-6 rounded-xl border bg-card p-6 md:grid-cols-[minmax(0,1fr)_16rem]" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const g = (k: string) => String(fd.get(k) ?? "");
      m.mutate({ data: {
        business_name: g("business_name"), business_email: g("business_email"), business_phone: g("business_phone"),
        account_name: g("account_name"), bank_name: g("bank_name"), account_number: g("account_number"),
        ifsc: g("ifsc"), upi_id: g("upi_id"), qr_data_url: qr,
      } });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        {f.map(([k, l]) => (
          <div key={k}><Label htmlFor={k}>{l}</Label><Input id={k} name={k} defaultValue={settings[k]} className="mt-1.5" /></div>
        ))}
        <Button type="submit" className="sm:col-span-2" disabled={m.isPending}>Save details</Button>
      </div>
      <div>
        <Label htmlFor="qr">Payment QR code</Label>
        <div className="mt-1.5 flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-muted">
          {qr ? <img src={qr} alt="Payment QR code" className="h-full w-full object-contain" /> : <span className="text-sm text-muted-foreground">No QR uploaded</span>}
        </div>
        <Input id="qr" type="file" accept="image/*" className="mt-2" onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 1_000_000) { toast.error("Please use an image under 1 MB"); return; }
          const r = new FileReader();
          r.onload = () => setQr(String(r.result));
          r.readAsDataURL(file);
        }} />
        {qr && <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => setQr("")}>Remove QR</Button>}
        <p className="mt-1 text-xs text-muted-foreground">Click "Save details" after uploading.</p>
      </div>
    </form>
  );
}
