"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { Ring } from "@/components/Ring";
import { GAMES, GAME_IDS } from "@/lib/games";
import { api } from "@/lib/client";
import type { UserState } from "@/lib/server";

type Progress = UserState & {
  bests: Record<string, number>;
  skills: Record<string, number> | null;
};

export default function Home() {
  const router = useRouter();
  const [s, setS] = useState<Progress | null>(null);

  useEffect(() => {
    api<Progress>("/api/progress").then(({ data }) => {
      if (!data.profile) router.replace("/onboarding");
      else setS(data);
    });
  }, [router]);

  if (!s?.profile) return <div className="mt-24 text-center text-muted">Loading...</div>;

  const left = Math.max(0, s.freeLimit - s.roundsCompleted);
  const goal = s.profile.daily_goal;

  return (
    <div>
      <header className="flex items-center justify-between">
        <Logo size={32} />
        <div className="flex items-center gap-2">
          <span className="chip" title="Day streak">
            🔥 {s.streak}
          </span>
          {s.premium ? (
            <span className="chip !border-brand text-brand">★ Premium</span>
          ) : (
            <Link href="/paywall" className="chip !border-brand text-brand">
              Go Premium
            </Link>
          )}
        </div>
      </header>

      {/* Level + daily goal */}
      <section className="card mt-6 flex items-center gap-5 p-5">
        <Ring value={Math.min(s.roundsCompleted, goal)} max={goal} size={92} stroke={11}>
          <div>
            <div className="font-display text-2xl font-extrabold leading-none">
              {Math.min(s.roundsCompleted, goal)}/{goal}
            </div>
            <div className="text-[11px] font-bold text-muted">today</div>
          </div>
        </Ring>
        <div className="flex-1">
          <div className="flex items-baseline justify-between">
            <span className="font-display text-xl font-extrabold">Level {s.level}</span>
            <span className="text-sm font-bold text-muted">
              {s.intoLevel}/{s.needed} XP
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(s.intoLevel / s.needed) * 100}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            {s.roundsCompleted >= goal ? "Daily goal done. Nice work!" : `${goal - Math.min(goal, s.roundsCompleted)} more to keep your streak.`}
          </p>
        </div>
      </section>

      {/* Games: 2 x 2 grid */}
      <h2 className="mt-8 text-2xl font-extrabold">Pick a game</h2>
      <section className="mt-3 grid grid-cols-2 gap-3">
        {GAME_IDS.map((id) => {
          const g = GAMES[id];
          return (
            <Link
              key={id}
              href={`/play/${id}`}
              className="card flex flex-col p-4 transition-transform active:translate-y-1"
              style={{ background: g.color, borderColor: "rgba(0,0,0,0.12)" }}
            >
              <span className="text-3xl">{g.emoji}</span>
              <span className="mt-2 font-display text-xl font-extrabold text-ink">{g.name}</span>
              <span className="mt-1 text-sm font-semibold text-ink/75">{g.tagline}</span>
              {s.bests[id] != null && <span className="mt-3 text-xs font-bold text-ink/70">Best: {s.bests[id]}</span>}
            </Link>
          );
        })}
      </section>

      {!s.premium && (
        <p className="mt-5 text-center text-sm font-semibold text-muted">
          {left > 0 ? `${left} free round${left === 1 ? "" : "s"} left today` : "Free rounds used. Back tomorrow, or go Premium."}
        </p>
      )}

      {s.skills && (
        <section className="card mt-8 p-5">
          <h3 className="text-xl font-extrabold">Your skills</h3>
          <p className="text-sm text-muted">Average of your last 10 rounds</p>
          <div className="mt-4 grid gap-3">
            {Object.entries(s.skills).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-sm font-bold capitalize">
                  <span>{k}</span>
                  <span>{v}</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-teal" style={{ width: `${v}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
