import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/lib/app.functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Owner login — Studio Desk" },
      { name: "description", content: "Owner access to clients and invoices." },
      { property: "og:title", content: "Owner login — Studio Desk" },
      { property: "og:description", content: "Owner access to clients and invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Login,
});

function Login() {
  const doLogin = useServerFn(login);
  const navigate = useNavigate();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <form
        className="w-full max-w-sm rounded-2xl border bg-card p-8"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const password = String(new FormData(e.currentTarget).get("password") ?? "");
          const res = await doLogin({ data: { password } });
          setBusy(false);
          if (res.ok) await navigate({ to: "/admin" });
          else setError(true);
        }}
      >
        <h1 className="font-display text-2xl font-bold">Owner login</h1>
        <Label htmlFor="password" className="mt-6 block">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" className="mt-1.5" required />
        {error && <p className="mt-2 text-sm text-destructive">Incorrect password</p>}
        <Button type="submit" className="mt-6 w-full" disabled={busy}>Enter</Button>
      </form>
    </main>
  );
}
