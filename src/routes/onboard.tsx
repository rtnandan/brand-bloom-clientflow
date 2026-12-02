import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitOnboarding } from "@/lib/app.functions";

export const Route = createFileRoute("/onboard")({
  head: () => ({
    meta: [
      { title: "Client onboarding — Studio Desk" },
      { name: "description", content: "Share your basic details to start your personal branding project." },
      { property: "og:title", content: "Client onboarding — Studio Desk" },
      { property: "og:description", content: "Share your basic details to start your personal branding project." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboard,
});

const fields = [
  { name: "name", label: "Full name", type: "input", required: true },
  { name: "designation", label: "Designation", type: "input", placeholder: "Founder, CEO, Coach…" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Personal number", type: "tel" },
  { name: "purpose", label: "Purpose", type: "textarea", placeholder: "Why do you want to build your personal brand?" },
  { name: "vision", label: "Your vision", type: "textarea", placeholder: "Where do you see your brand in 1 year?" },
  { name: "access_links", label: "Access links", type: "textarea", placeholder: "Instagram, LinkedIn, website, drive folders…" },
  { name: "deliverables", label: "Expected deliverables", type: "textarea", placeholder: "e.g. 12 posts/month, 4 reels, LinkedIn profile revamp" },
] as const;

function Onboard() {
  const submit = useServerFn(submitOnboarding);
  const [done, setDone] = useState(false);
  const m = useMutation({
    mutationFn: submit,
    onSuccess: () => setDone(true),
    onError: () => toast.error("Something went wrong. Please try again."),
  });

  if (done)
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-display text-4xl font-bold">Thank you!</h1>
          <p className="mt-4 text-muted-foreground">We've received your details and will be in touch shortly.</p>
          <Button asChild variant="ghost" className="mt-6"><Link to="/">Back home</Link></Button>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-background px-6 py-12">
      <form
        className="mx-auto max-w-2xl rounded-2xl border bg-card p-8 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const get = (k: string) => String(f.get(k) ?? "");
          m.mutate({
            data: {
              name: get("name"), designation: get("designation"), email: get("email"), phone: get("phone"),
              purpose: get("purpose"), vision: get("vision"), access_links: get("access_links"), deliverables: get("deliverables"),
            },
          });
        }}
      >
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">Onboarding</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Tell us about you</h1>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {fields.map((fd) => (
            <div key={fd.name} className={fd.type === "textarea" ? "sm:col-span-2" : ""}>
              <Label htmlFor={fd.name}>{fd.label}{"required" in fd && fd.required ? " *" : ""}</Label>
              {fd.type === "textarea" ? (
                <Textarea id={fd.name} name={fd.name} rows={3} className="mt-1.5" placeholder={"placeholder" in fd ? fd.placeholder : ""} />
              ) : (
                <Input id={fd.name} name={fd.name} type={fd.type === "input" ? "text" : fd.type} className="mt-1.5"
                  required={"required" in fd && fd.required} placeholder={"placeholder" in fd ? fd.placeholder : ""} />
              )}
            </div>
          ))}
        </div>
        <Button type="submit" size="lg" className="mt-8 w-full" disabled={m.isPending}>
          {m.isPending ? "Sending…" : "Submit details"}
        </Button>
      </form>
    </main>
  );
}
