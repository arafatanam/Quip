"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ring } from "./Ring";
import type { DeliveryMetrics } from "@/lib/metrics";
import type { Judgement } from "@/lib/judge";

export interface RoundResult {
  overall: number;
  content: Judgement["content"];
  metrics: DeliveryMetrics;
  judgement: Judgement;
  hits?: { word: string; hit: boolean }[];
  xp: number;
  personalBest: boolean;
  levelUp: boolean;
  level: number;
  intoLevel: number;
  needed: number;
  streak: number;
  goalMet: boolean;
  roundsCompleted: number;
  dailyGoal: number;
  premium: boolean;
}

function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

const scoreColor = (n: number) => (n >= 80 ? "var(--color-teal)" : n >= 60 ? "var(--color-brand)" : "var(--color-coral)");

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-sm font-bold">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full" style={{ width: `${value}%`, background: scoreColor(value) }} />
      </div>
    </div>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div className={`card p-3 text-center ${good ? "" : "!border-coral"}`}>
      <div className="font-display text-2xl font-extrabold">{value}</div>
      <div className="text-xs font-bold text-muted">{label}</div>
    </div>
  );
}

export function ResultView({
  r,
  color,
  first,
  onAgain,
}: {
  r: RoundResult;
  color: string;
  first: boolean;
  onAgain: () => void;
}) {
  const shown = useCountUp(r.overall);
  const m = r.metrics;
  const j = r.judgement;
  const locked = !r.premium;

  return (
    <div className="anim-pop">
      <div className="relative flex flex-col items-center">
        <Ring value={shown} max={100} size={180} stroke={16} color={scoreColor(r.overall)}>
          <div>
            <div className="font-display text-5xl font-extrabold leading-none">{shown}</div>
            <div className="text-xs font-bold text-muted">out of 100</div>
          </div>
        </Ring>
        <span className="anim-float absolute top-2 right-6 font-display text-2xl font-extrabold text-brand">+{r.xp} XP</span>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {r.personalBest && <span className="chip !border-teal text-teal">New personal best</span>}
          {r.levelUp && <span className="chip !border-brand text-brand">Level {r.level}!</span>}
          {r.goalMet && <span className="chip !border-coral text-coral">🔥 Streak {r.streak}</span>}
        </div>
      </div>

      {/* Verdict bubble */}
      <div className="relative mt-6 rounded-3xl p-5 font-display text-xl font-bold" style={{ background: color }}>
        {j.verdict}
        <span className="absolute -top-2 left-10 h-5 w-5 rotate-45" style={{ background: color }} />
      </div>

      {r.hits && r.hits.length > 0 && (
        <section className="card mt-5 p-4">
          <h3 className="font-display text-lg font-extrabold">Word receipt</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {r.hits.map((h) => (
              <span key={h.word} className={`chip ${h.hit ? "!border-teal text-teal" : "!border-coral text-coral line-through"}`}>
                {h.hit ? "✓" : "✗"} {h.word}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="card mt-5 p-4">
        <h3 className="font-display text-lg font-extrabold">Top fix</h3>
        <p className="mt-1 font-semibold">{j.fixes[0]}</p>
      </section>

      <div className="relative mt-5">
        <div className={locked ? "pointer-events-none select-none blur-sm" : ""} aria-hidden={locked}>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="words / min" value={String(m.wpm)} good={m.wpm >= 120 && m.wpm <= 180} />
            <Stat label="fillers / min" value={String(m.fillersPerMin)} good={m.fillersPerMin <= 3} />
            <Stat label="long pauses" value={String(m.longPauses)} good={m.longPauses <= 1} />
            <Stat label="hedges" value={String(m.hedges)} good={m.hedges <= 2} />
          </div>

          <section className="card mt-5 grid gap-3 p-4">
            <Bar label="Clarity" value={r.content.clarity} />
            <Bar label="Structure" value={r.content.structure} />
            <Bar label="Persuasion" value={r.content.persuasion} />
            <Bar label="Game skill" value={r.content.game} />
          </section>

          <section className="card mt-5 p-4">
            <h3 className="font-display text-lg font-extrabold">What worked</h3>
            <ul className="mt-1 grid gap-1">
              {j.strengths.map((s) => (
                <li key={s} className="font-semibold">✓ {s}</li>
              ))}
            </ul>
            {j.fixes[1] && (
              <>
                <h3 className="mt-4 font-display text-lg font-extrabold">Also try</h3>
                <p className="font-semibold">{j.fixes[1]}</p>
              </>
            )}
          </section>

          {j.rewrite.original && (
            <section className="card mt-5 p-4">
              <h3 className="font-display text-lg font-extrabold">Say it sharper</h3>
              <p className="mt-2 text-muted line-through">{j.rewrite.original}</p>
              <p className="mt-2 font-bold">{j.rewrite.improved}</p>
            </section>
          )}
        </div>

        {locked && (
          <div className="absolute inset-0 grid place-items-center">
            <Link href="/paywall" className="btn btn-primary shadow-xl">
              Unlock full feedback
            </Link>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-3">
        {first ? (
          <Link href="/paywall" className="btn btn-primary w-full">
            See my plan
          </Link>
        ) : (
          <>
            <button className="btn btn-primary w-full" onClick={onAgain}>
              Play again
            </button>
            <Link href="/home" className="btn btn-ghost w-full">
              Home
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
