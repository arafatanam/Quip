"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QuipMark } from "@/components/Logo";
import { GOALS } from "@/lib/games";
import { api } from "@/lib/client";
import type { UserState } from "@/lib/server";

const PLANS = [
  { id: "yearly", name: "Yearly", price: "$49.99", per: "/year", note: "$4.17/mo · 3-day free trial", badge: "Save 48%" },
  { id: "monthly", name: "Monthly", price: "$7.99", per: "/month", note: "Cancel anytime", badge: "" },
];

const PERKS = [
  "Unlimited rounds every day",
  "Full feedback: every metric and a rewrite of your answer",
  "All 30 levels and harder challenges",
  "1 streak freeze every week",
];

export default function Paywall() {
  const router = useRouter();
  const [s, setS] = useState<UserState | null>(null);
  const [plan, setPlan] = useState("yearly");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api<UserState>("/api/progress").then(({ data }) => setS(data));
  }, []);

  async function unlock() {
    setBusy(true);
    const { ok, data } = await api<{ error?: string }>("/api/premium", {});
    if (ok) router.replace("/home");
    else {
      setMsg(data.error ?? "Payments are coming soon.");
      setBusy(false);
    }
  }

  const goal = GOALS.find((g) => g.id === s?.profile?.goal);

  return (
    <div className="flex min-h-[85dvh] flex-col">
      <div className="flex justify-end">
        <button className="text-sm font-bold text-muted" onClick={() => router.replace("/home")}>
          Not now
        </button>
      </div>

      {s?.profile && (
        <section className="card anim-pop mt-2 p-5">
          <div className="text-xs font-extrabold uppercase tracking-wider text-brand">Your plan</div>
          <div className="mt-2 font-display text-xl font-extrabold">
            {goal?.emoji} {goal?.label}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {s.profile.pain_points.map((p) => (
              <span key={p} className="chip text-xs">
                Fix: {p}
              </span>
            ))}
            <span className="chip text-xs">{s.profile.daily_goal} rounds/day</span>
          </div>
        </section>
      )}

      <div className="mt-6 flex items-center gap-3">
        <QuipMark size={48} />
        <h1 className="text-3xl font-extrabold leading-tight">Get sharp faster with Premium</h1>
      </div>

      <ul className="mt-5 grid gap-2">
        {PERKS.map((p) => (
          <li key={p} className="flex items-start gap-2 font-semibold">
            <span className="text-teal">✓</span>
            {p}
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-3">
        {PLANS.map((p) => (
          <button
            key={p.id}
            onClick={() => setPlan(p.id)}
            className={`card relative flex items-center justify-between p-4 text-left ${plan === p.id ? "!border-brand bg-orange-50" : ""}`}
          >
            <div>
              <div className="font-display text-xl font-extrabold">{p.name}</div>
              <div className="text-sm text-muted">{p.note}</div>
            </div>
            <div className="text-right">
              <span className="font-display text-2xl font-extrabold">{p.price}</span>
              <span className="text-sm text-muted">{p.per}</span>
            </div>
            {p.badge && (
              <span className="absolute -top-3 right-4 rounded-full bg-brand px-3 py-0.5 text-xs font-extrabold text-white">
                {p.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-auto pt-8">
        {s?.betaUnlock ? (
          <>
            <button className="btn btn-primary w-full" disabled={busy} onClick={unlock}>
              Unlock Premium, free during beta
            </button>
            <p className="mt-2 text-center text-xs text-muted">Payments go live after the beta. No card needed now.</p>
          </>
        ) : (
          <button className="btn btn-primary w-full" disabled>
            Payments coming soon
          </button>
        )}
        {msg && <p className="mt-2 text-center text-sm text-coral">{msg}</p>}
        <button className="btn btn-ghost mt-3 w-full" onClick={() => router.replace("/home")}>
          Continue with free (3 rounds/day)
        </button>
      </div>
    </div>
  );
}
