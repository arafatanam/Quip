"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QuipMark } from "@/components/Logo";
import { Wave } from "@/components/Ring";
import { useRecorder } from "@/components/useRecorder";
import { CONTEXTS, GOALS, PAIN_POINTS, type GoalId } from "@/lib/games";
import { api } from "@/lib/client";

const STEPS = ["welcome", "goal", "context", "rating", "pains", "daily", "mic"] as const;

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<GoalId | null>(null);
  const [contexts, setContexts] = useState<string[]>([]);
  const [rating, setRating] = useState(3);
  const [pains, setPains] = useState<string[]>([]);
  const [daily, setDaily] = useState(3);
  const [micOk, setMicOk] = useState(false);
  const [saving, setSaving] = useState(false);
  const rec = useRecorder();

  const toggle = (list: string[], set: (v: string[]) => void, v: string, max = 3) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : list.length < max ? [...list, v] : list);

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  async function testMic() {
    try {
      await rec.ensureStream();
      setTimeout(() => setMicOk(true), 1500);
    } catch {
      /* error shown below */
    }
  }

  async function finish() {
    setSaving(true);
    const { ok } = await api("/api/onboarding", {
      goal,
      contexts,
      self_rating: rating,
      pain_points: pains,
      daily_goal: daily,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    if (ok) router.push("/play/off-the-cuff?first=1");
    else setSaving(false);
  }

  const id = STEPS[step];
  const canNext =
    id === "welcome" ||
    (id === "goal" && goal) ||
    id === "context" ||
    id === "rating" ||
    id === "pains" ||
    id === "daily";

  return (
    <div className="flex min-h-[85dvh] flex-col">
      {/* Progress bar */}
      <div className="flex items-center gap-3">
        {step > 0 && (
          <button onClick={back} className="text-2xl text-muted" aria-label="Back">
            ←
          </button>
        )}
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-brand transition-all"
            style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <div key={id} className="anim-pop mt-8 flex-1">
        {id === "welcome" && (
          <div className="text-center">
            <div className="flex justify-center">
              <QuipMark size={96} />
            </div>
            <h1 className="mt-6 text-4xl font-extrabold">Hey, I&apos;m Quip.</h1>
            <p className="mt-3 text-lg text-muted">
              I&apos;ll help you think on your feet and speak with confidence. Let&apos;s set up your plan. It takes a minute.
            </p>
          </div>
        )}

        {id === "goal" && (
          <>
            <h2 className="text-3xl font-extrabold">What do you want to get better at?</h2>
            <div className="mt-6 grid gap-3">
              {GOALS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGoal(g.id)}
                  className={`card flex items-center gap-3 p-4 text-left font-bold ${goal === g.id ? "!border-brand bg-orange-50" : ""}`}
                >
                  <span className="text-2xl">{g.emoji}</span>
                  {g.label}
                </button>
              ))}
            </div>
          </>
        )}

        {id === "context" && (
          <>
            <h2 className="text-3xl font-extrabold">Which fits you?</h2>
            <p className="mt-2 text-muted">Pick up to 3.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {CONTEXTS.map((c) => (
                <button key={c} onClick={() => toggle(contexts, setContexts, c)} className={`chip ${contexts.includes(c) ? "chip-on" : ""}`}>
                  {c}
                </button>
              ))}
            </div>
          </>
        )}

        {id === "rating" && (
          <>
            <h2 className="text-3xl font-extrabold">How do you feel speaking off the cuff?</h2>
            <div className="mt-8 grid grid-cols-5 gap-2">
              {["😰", "😬", "🙂", "😎", "🔥"].map((e, i) => (
                <button
                  key={e}
                  onClick={() => setRating(i + 1)}
                  className={`card aspect-square text-3xl ${rating === i + 1 ? "!border-brand bg-orange-50" : ""}`}
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-between text-sm text-muted">
              <span>Nervous</span>
              <span>Natural</span>
            </div>
          </>
        )}

        {id === "pains" && (
          <>
            <h2 className="text-3xl font-extrabold">What trips you up?</h2>
            <p className="mt-2 text-muted">Pick up to 3. Your feedback will focus here.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {PAIN_POINTS.map((p) => (
                <button
                  key={p}
                  onClick={() => toggle(pains, setPains, p)}
                  className={`card p-4 font-bold ${pains.includes(p) ? "!border-brand bg-orange-50" : ""}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </>
        )}

        {id === "daily" && (
          <>
            <h2 className="text-3xl font-extrabold">Pick a daily goal</h2>
            <div className="mt-6 grid gap-3">
              {[
                { n: 1, label: "Casual", sub: "1 round a day, about 2 min" },
                { n: 3, label: "Regular", sub: "3 rounds a day, about 6 min" },
                { n: 5, label: "Serious", sub: "5 rounds a day, about 10 min" },
              ].map((o) => (
                <button
                  key={o.n}
                  onClick={() => setDaily(o.n)}
                  className={`card flex items-center justify-between p-4 text-left ${daily === o.n ? "!border-brand bg-orange-50" : ""}`}
                >
                  <span className="font-display text-xl font-bold">{o.label}</span>
                  <span className="text-sm text-muted">{o.sub}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {id === "mic" && (
          <div className="text-center">
            <h2 className="text-3xl font-extrabold">Quick mic check</h2>
            <p className="mt-2 text-muted">Allow your mic, then say &ldquo;Hi Quip!&rdquo;</p>
            <div className="card mt-8 p-6">
              <Wave level={rec.level} color="var(--color-brand)" />
              {!micOk ? (
                <button className="btn btn-ghost mt-6" onClick={testMic}>
                  🎙️ Turn on mic
                </button>
              ) : (
                <p className="mt-6 font-bold text-teal">Sounds great!</p>
              )}
              {rec.error && <p className="mt-4 text-sm text-coral">{rec.error}</p>}
            </div>
            <p className="mt-6 text-sm text-muted">Next up: your first round. Audio is never stored.</p>
          </div>
        )}
      </div>

      <div className="pt-8">
        {id !== "mic" ? (
          <button className="btn btn-primary w-full" disabled={!canNext} onClick={next}>
            {id === "welcome" ? "Let's go" : "Continue"}
          </button>
        ) : (
          <button className="btn btn-primary w-full" disabled={!micOk || saving} onClick={finish}>
            {saving ? "Saving..." : "Start my first round"}
          </button>
        )}
      </div>
    </div>
  );
}
