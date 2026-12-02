import { createFileRoute, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { getPublicInvoice } from "@/lib/app.functions";
import { formatINR, invoiceStatus } from "@/lib/money";

const invQuery = (id: string) =>
  queryOptions({
    queryKey: ["invoice", id],
    queryFn: async () => {
      const r = await getPublicInvoice({ data: { id } });
      if (!r) throw notFound();
      return r;
    },
  });

export const Route = createFileRoute("/invoice/$id")({
  loader: ({ context, params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(invQuery(params.id));
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `Invoice ${loaderData.invoice.number}` : "Invoice" },
      { name: "description", content: "Your invoice and payment details." },
      { property: "og:title", content: loaderData ? `Invoice ${loaderData.invoice.number}` : "Invoice" },
      { property: "og:description", content: "Your invoice and payment details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: InvError,
  notFoundComponent: () => <p className="p-12 text-center">Invoice not found.</p>,
  component: InvoicePage,
});

function InvError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <div className="p-12 text-center"><p>Couldn't load this invoice.</p><Button className="mt-4" onClick={() => { router.invalidate(); reset(); }}>Try again</Button></div>;
}

function InvoicePage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(invQuery(id));
  const { invoice: inv, client, settings: s } = data;
  const status = invoiceStatus(inv.total_paise, inv.paid_paise);
  const due = inv.total_paise - inv.paid_paise;

  return (
    <main className="min-h-screen bg-background px-4 py-10 print:bg-card print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl justify-end gap-2 print:hidden">
        <Button onClick={() => window.print()}>Download PDF</Button>
      </div>
      <article className="mx-auto max-w-3xl rounded-2xl border bg-card p-10 print:rounded-none print:border-0">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h1 className="font-display text-3xl font-bold">{s?.business_name || "Invoice"}</h1>
            <p className="text-sm text-muted-foreground">{s?.business_email}{s?.business_phone ? ` · ${s.business_phone}` : ""}</p>
          </div>
          <div className="text-right">
            <p className="text-sm uppercase tracking-[0.2em] text-primary">Invoice</p>
            <p className="font-semibold">{inv.number}</p>
            <p className="text-sm text-muted-foreground">Issued {inv.issue_date}{inv.due_date ? ` · Due ${inv.due_date}` : ""}</p>
            <p className="mt-1 text-sm font-semibold">{status === "paid" ? "PAID" : status === "partial" ? "PARTLY PAID" : "UNPAID"}</p>
          </div>
        </div>

        <div className="mt-8">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Billed to</p>
          <p className="font-semibold">{client?.name}</p>
          <p className="text-sm text-muted-foreground">{[client?.designation, client?.email, client?.phone].filter(Boolean).join(" · ")}</p>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 font-medium">Description</th><th className="py-2 text-right font-medium">Amount</th></tr></thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="border-b"><td className="py-3">{it.description}</td><td className="py-3 text-right">{formatINR(it.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td className="pt-4 text-right font-medium">Total</td><td className="pt-4 text-right font-display text-xl font-bold">{formatINR(inv.total_paise)}</td></tr>
            {inv.paid_paise > 0 && <tr><td className="pt-1 text-right text-muted-foreground">Received</td><td className="pt-1 text-right">{formatINR(inv.paid_paise)}</td></tr>}
            {inv.paid_paise > 0 && <tr><td className="pt-1 text-right font-medium">Balance due</td><td className="pt-1 text-right font-semibold">{formatINR(Math.max(due, 0))}</td></tr>}
          </tfoot>
        </table>

        {inv.notes && <p className="mt-6 whitespace-pre-wrap text-sm text-muted-foreground">{inv.notes}</p>}

        {status !== "paid" && (
          <section className="mt-10 grid gap-6 rounded-xl bg-muted p-6 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div className="min-w-0 text-sm">
              <h2 className="font-display text-lg font-bold">Payment details</h2>
              <dl className="mt-3 space-y-1">
                {([["Account name", s?.account_name], ["Bank", s?.bank_name], ["Account no.", s?.account_number], ["IFSC", s?.ifsc], ["UPI", s?.upi_id]] as const).map(([k, v]) =>
                  v ? <div key={k} className="grid grid-cols-[7rem_minmax(0,1fr)]"><dt className="text-muted-foreground">{k}</dt><dd className="break-words font-medium">{v}</dd></div> : null)}
              </dl>
              <div className="mt-4 print:hidden">
                <Button variant="outline" disabled>Pay online — not set up yet</Button>
              </div>
            </div>
            {s?.qr_data_url && <img src={s.qr_data_url} alt="Scan to pay" className="w-40 rounded-lg bg-card p-2" />}
          </section>
        )}
      </article>
    </main>
  );
}
