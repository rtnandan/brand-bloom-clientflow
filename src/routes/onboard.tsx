import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { submitOnboarding } from "@/lib/app.functions";
import { personalBrandingGoals } from "@/lib/onboarding";

export const Route = createFileRoute("/onboard")({
  head: () => ({
    meta: [
      { title: "Personal branding intake — Studio Desk" },
      { name: "description", content: "Share your contact details, 90-day goals, audience, and posting preferences." },
      { property: "og:title", content: "Personal branding intake — Studio Desk" },
      { property: "og:description", content: "Share your contact details, 90-day goals, audience, and posting preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboard,
});

function Onboard() {
  const submit = useServerFn(submitOnboarding);
  const [done, setDone] = useState(false);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [postingMethod, setPostingMethod] = useState("");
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
        className="mx-auto max-w-3xl rounded-xl border bg-card p-6 shadow-sm sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const get = (k: string) => String(f.get(k) ?? "");
          m.mutate({
            data: {
              name: get("name"),
              designation: get("designation"),
              phone: get("phone"),
              email: get("email"),
              purpose: selectedGoals,
              communication_channel: get("communication_channel"),
              target_90_days: get("target_90_days"),
              approval_hours: get("approval_hours"),
              not_approved_action: get("not_approved_action"),
              posting_method: postingMethod,
              inspired_creators: get("inspired_creators"),
              target_audience: get("target_audience"),
              deliverables: get("deliverables"),
            },
          });
        }}
      >
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">Client onboarding</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Tell us about your brand</h1>
        <p className="mt-2 text-sm text-muted-foreground">Your goals, audience, and working preferences.</p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Name *</Label>
            <Input id="name" name="name" required maxLength={200} className="mt-1.5" autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="designation">Designation</Label>
            <Input id="designation" name="designation" placeholder="Founder, CEO, Coach…" maxLength={200} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="phone">Personal number</Label>
            <Input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="email">Personal email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" maxLength={200} className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="communication_channel">Primary communication channel</Label>
            <Input id="communication_channel" name="communication_channel" placeholder="WhatsApp, email, Instagram DM…" maxLength={200} className="mt-1.5" />
          </div>

          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">What is the purpose of your personal brand?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {personalBrandingGoals.map((goal) => {
                const id = `goal-${goal.toLowerCase()}`;
                return (
                  <Label key={goal} htmlFor={id} className="flex min-h-11 items-center gap-3 rounded-md border px-3 py-2 font-normal">
                    <Checkbox
                      id={id}
                      checked={selectedGoals.includes(goal)}
                      onCheckedChange={(checked) => setSelectedGoals((current) =>
                        checked === true ? [...current, goal] : current.filter((value) => value !== goal),
                      )}
                    />
                    {goal}
                  </Label>
                );
              })}
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <Label htmlFor="target_90_days">What exact result do you want in the next 90 days?</Label>
            <Textarea id="target_90_days" name="target_90_days" rows={3} maxLength={3000} className="mt-1.5" placeholder="Views, followers, leads, impressions, or another clear goal…" />
          </div>
          <div>
            <Label htmlFor="approval_hours">How many hours do you need to approve content?</Label>
            <Input id="approval_hours" name="approval_hours" type="number" min="1" step="1" className="mt-1.5" placeholder="e.g. 24" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="not_approved_action">If content is not approved in time, what should we do?</Label>
            <Textarea id="not_approved_action" name="not_approved_action" rows={2} maxLength={2000} className="mt-1.5" />
          </div>

          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">Who should post the content?</legend>
            <RadioGroup value={postingMethod} onValueChange={setPostingMethod} className="mt-3 grid gap-3 sm:grid-cols-2">
              <Label htmlFor="post-client" className="flex min-h-11 items-center gap-3 rounded-md border px-3 py-2 font-normal">
                <RadioGroupItem id="post-client" value="I will post" />
                I will post
              </Label>
              <Label htmlFor="post-agency" className="flex min-h-11 items-center gap-3 rounded-md border px-3 py-2 font-normal">
                <RadioGroupItem id="post-agency" value="You post for me" />
                You post for me
              </Label>
            </RadioGroup>
          </fieldset>

          <div className="sm:col-span-2">
            <Label htmlFor="inspired_creators">Name up to 5 creators or founders who inspire you</Label>
            <Textarea id="inspired_creators" name="inspired_creators" rows={3} maxLength={1500} className="mt-1.5" placeholder="One name per line" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="target_audience">Who is your ideal audience?</Label>
            <Textarea id="target_audience" name="target_audience" rows={3} maxLength={3000} className="mt-1.5" placeholder="The people you want to reach (your ideal customer profile)…" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="deliverables">Expected deliverables <span className="text-muted-foreground">(optional)</span></Label>
            <Textarea id="deliverables" name="deliverables" rows={2} maxLength={3000} className="mt-1.5" placeholder="Leave blank if you want us to take care of everything." />
          </div>
        </div>
        <Button type="submit" size="lg" className="mt-8 w-full" disabled={m.isPending}>
          {m.isPending ? "Sending…" : "Submit details"}
        </Button>
      </form>
    </main>
  );
}
