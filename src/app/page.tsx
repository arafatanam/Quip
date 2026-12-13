"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { GAMES, GAME_IDS } from "@/lib/games";
import { api } from "@/lib/client";

export default function Landing() {
  const router = useRouter();
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ profile: unknown }>("/api/progress").then(({ data }) => {
      if (data.profile) router.replace("/home");
      else setHasProfile(false);
    });
  }, [router]);

  return (
    <div className="flex min-h-[85dvh] flex-col">
      <header className="flex items-center justify-between">
        <Logo />
      </header>

      <section className="mt-10 text-center">
        <h1 className="anim-pop text-5xl font-extrabold leading-[1.05]">
          Think fast.
          <br />
          <span className="text-brand">Speak sharp.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-lg text-muted">
          Quick speaking games with instant AI feedback. A few minutes a day.
        </p>
      </section>

      <section className="mt-8 grid grid-cols-2 gap-3">
        {GAME_IDS.map((id, i) => (
          <div
            key={id}
            className="anim-drop card p-4 text-left"
            style={{ animationDelay: `${i * 90}ms`, borderColor: GAMES[id].color }}
          >
            <div className="text-2xl">{GAMES[id].emoji}</div>
            <div className="mt-1 font-display text-lg font-bold">{GAMES[id].name}</div>
          </div>
        ))}
      </section>

      <div className="mt-auto pt-10">
        <button
          className="btn btn-primary w-full"
          disabled={hasProfile === null}
          onClick={() => router.push("/onboarding")}
        >
          Get started
        </button>
        <p className="mt-3 text-center text-sm text-muted">Free to try. No sign-up needed.</p>
      </div>
    </div>
  );
}
