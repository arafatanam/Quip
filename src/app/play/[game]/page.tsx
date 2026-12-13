"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Ring, Wave } from "@/components/Ring";
import { useRecorder } from "@/components/useRecorder";
import { ResultView, type RoundResult } from "@/components/ResultView";
import { GAMES, isGameId, type GameId, type Timing } from "@/lib/games";
import { api, transcribeBlob, type Clip } from "@/lib/client";

type Phase = "loading" | "ready" | "prep" | "talk" | "working" | "result" | "limit" | "error";

interface StartResp {
  roundId: string;
  game: GameId;
  tier: number;
  timing: Timing;
  prompt: string;
  words: string[];
  error?: string;
}

const RULES: Record<GameId, string[]> = {
  "flip-side": ["You get a claim.", "Argue FOR it until the buzzer.", "Then flip and argue AGAINST it."],
  "word-drop": ["Talk about the topic.", "Words drop in while you talk.", "Work each word in before the next one lands."],
  "off-the-cuff": ["You get a topic.", "Use the prep time to plan.", "Make your point: point, reason, example, point."],
  "hot-seat": ["Answer 3 questions.", "Each follow-up builds on your answers.", "Be direct and give examples."],
};

export default function PlayPage() {
  return (
    <Suspense fallback={<div className="mt-24 text-center text-muted">Loading...</div>}>
      <Play />
    </Suspense>
  );
}

function Play() {
  const params = useParams<{ game: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const first = search.get("first") === "1";
  const gameId = isGameId(params.game) ? params.game : null;
  const game = gameId ? GAMES[gameId] : null;

  const rec = useRecorder();
  const [phase, setPhase] = useState<Phase>("loading");
  const [round, setRound] = useState<StartResp | null>(null);
  const [errMsg, setErrMsg] = useState("");
  const [working, setWorking] = useState("");
  const [t, setT] = useState(0); // seconds elapsed in current prep/talk phase
  const [question, setQuestion] = useState("");
  const [qIndex, setQIndex] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);

  const clipsRef = useRef<Clip[]>([]);
  const phaseStartRef = useRef(0);
  const endingRef = useRef(false);

  const startRound = useCallback(async () => {
    if (!gameId) return;
    setPhase("loading");
    setResult(null);
    clipsRef.current = [];
    setQIndex(0);
    const { ok, status, data } = await api<StartResp>("/api/rounds/start", { game: gameId, first });
    if (status === 402) return setPhase("limit");
    if (status === 409) return router.replace("/onboarding");
    if (!ok) {
      setErrMsg(data.error ?? "Something went wrong.");
      return setPhase("error");
    }
    setRound(data);
    setQuestion(data.prompt);
    setPhase("ready");
  }, [gameId, first, router]);

  useEffect(() => {
    startRound();
  }, [startRound]);

  const timing = round?.timing;
  const talkTotal = timing ? (gameId === "flip-side" ? timing.talkS * 2 : timing.talkS) : 0;

  // Tick timer during prep and talk.
  useEffect(() => {
    if (phase !== "prep" && phase !== "talk") return;
    const id = setInterval(() => setT((performance.now() - phaseStartRef.current) / 1000), 100);
    return () => clearInterval(id);
  }, [phase]);

  const beginPrep = async () => {
    try {
      await rec.ensureStream();
    } catch {
      return;
    }
    phaseStartRef.current = performance.now();
    setT(0);
    setPhase("prep");
  };

  const beginTalk = useCallback(async () => {
    endingRef.current = false;
    await rec.start();
    phaseStartRef.current = performance.now();
    setT(0);
    setPhase("talk");
  }, [rec]);

  const submit = useCallback(async () => {
    if (!round) return;
    setWorking("Judging your round...");
    const interval = round.timing.wordIntervalS ?? 12;
    const clip0 = clipsRef.current[0];
    const body = {
      roundId: round.roundId,
      clips: clipsRef.current,
      flipAtS: gameId === "flip-side" ? round.timing.talkS : undefined,
      drops:
        gameId === "word-drop"
          ? round.words.map((w, i) => ({ word: w, atS: interval * (i + 0.5) })).filter((d) => d.atS <= (clip0?.durationS ?? 0))
          : undefined,
    };
    const { ok, data } = await api<RoundResult & { error?: string }>("/api/rounds/submit", body);
    if (!ok) {
      setErrMsg(data.error ?? "Could not score this round.");
      return setPhase("error");
    }
    setResult(data);
    setPhase("result");
  }, [round, gameId]);

  const finishTalk = useCallback(async () => {
    if (endingRef.current || !round) return;
    endingRef.current = true;
    const { blob, durationS } = await rec.stop();
    setPhase("working");
    setWorking("Listening back...");
    try {
      const clip = await transcribeBlob(blob, durationS);
      if (gameId === "hot-seat") clip.question = question;
      clipsRef.current.push(clip);

      if (gameId === "hot-seat" && qIndex < (round.timing.questions ?? 3) - 1) {
        setWorking("Thinking of a follow-up...");
        const qa = clipsRef.current.map((c) => ({ question: c.question ?? "", answer: c.text }));
        const { data } = await api<{ question: string }>("/api/hotseat/next", { qa });
        setQuestion(data.question);
        setQIndex((i) => i + 1);
        phaseStartRef.current = performance.now();
        setT(0);
        setPhase("prep");
        return;
      }
      await submit();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("error");
    }
  }, [rec, round, gameId, question, qIndex, submit]);

  // Auto-advance when timers run out.
  useEffect(() => {
    if (!timing) return;
    if (phase === "prep" && t >= timing.prepS) beginTalk();
    if (phase === "talk" && t >= talkTotal) finishTalk();
  }, [t, phase, timing, talkTotal, beginTalk, finishTalk]);

  if (!game || !gameId) {
    return (
      <div className="mt-24 text-center">
        <p className="font-bold">That game doesn&apos;t exist.</p>
        <Link href="/home" className="btn btn-ghost mt-4">Home</Link>
      </div>
    );
  }

  // ---------- Talk-phase helpers ----------
  const flipped = gameId === "flip-side" && timing ? t >= timing.talkS : false;
  const interval = timing?.wordIntervalS ?? 12;
  const dropped = gameId === "word-drop" && round ? round.words.filter((_, i) => t >= interval * (i + 0.5)) : [];
  const currentWord = dropped[dropped.length - 1];
  const remaining = Math.max(0, Math.ceil((phase === "prep" ? timing?.prepS ?? 0 : talkTotal) - t));

  return (
    <div className="flex min-h-[85dvh] flex-col">
      <header className="flex items-center justify-between">
        <Link href={first ? "#" : "/home"} className="text-2xl text-muted" aria-label="Close">
          ✕
        </Link>
        <span className="chip" style={{ background: game.color, borderColor: "transparent" }}>
          {game.emoji} {game.name}
        </span>
        <span className="w-6" />
      </header>

      {phase === "loading" && <p className="mt-24 text-center text-muted">Setting up your round...</p>}

      {phase === "ready" && round && (
        <div className="anim-pop mt-10 flex flex-1 flex-col">
          <h1 className="text-4xl font-extrabold">{game.name}</h1>
          <p className="mt-2 text-lg text-muted">{game.tagline}</p>
          <ol className="card mt-6 grid gap-3 p-5">
            {RULES[gameId].map((r, i) => (
              <li key={r} className="flex items-center gap-3 font-semibold">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-display font-extrabold text-ink" style={{ background: game.color }}>
                  {i + 1}
                </span>
                {r}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-center text-sm text-muted">
            {timing?.prepS}s prep · {gameId === "flip-side" ? `${timing?.talkS}s per side` : gameId === "hot-seat" ? `${timing?.talkS}s per answer` : `${timing?.talkS}s talk`}
          </p>
          {rec.error && <p className="mt-3 text-center text-sm text-coral">{rec.error}</p>}
          <button className="btn btn-primary mt-auto w-full" onClick={beginPrep}>
            I&apos;m ready
          </button>
        </div>
      )}

      {phase === "prep" && round && (
        <div className="mt-8 flex flex-1 flex-col items-center text-center">
          <div className="text-sm font-extrabold uppercase tracking-wider text-muted">
            {gameId === "hot-seat" ? `Question ${qIndex + 1} of 3` : gameId === "word-drop" ? "Your topic" : gameId === "flip-side" ? "The claim" : "Your topic"}
          </div>
          <h2 className="anim-pop mt-3 text-3xl font-extrabold leading-tight">{question}</h2>
          <div className="mt-10">
            <Ring value={(timing?.prepS ?? 0) - t} max={timing?.prepS ?? 1} color={game.color}>
              <div>
                <div className="font-display text-6xl font-extrabold">{remaining}</div>
                <div className="text-sm font-bold text-muted">get ready</div>
              </div>
            </Ring>
          </div>
          <button className="btn btn-ghost mt-auto w-full" onClick={beginTalk}>
            Start talking now
          </button>
        </div>
      )}

      {phase === "talk" && round && (
        <div className="mt-6 flex flex-1 flex-col items-center text-center">
          {gameId === "flip-side" && (
            <div
              key={flipped ? "against" : "for"}
              className="anim-pop rounded-full px-6 py-2 font-display text-2xl font-extrabold text-white"
              style={{ background: flipped ? "var(--color-ink)" : "var(--color-coral)" }}
            >
              {flipped ? "Now argue AGAINST" : "Argue FOR"}
            </div>
          )}
          <p className="mt-4 text-xl font-bold leading-snug">{question}</p>

          {gameId === "word-drop" && (
            <div className="mt-6 h-24">
              {currentWord ? (
                <div key={currentWord} className="anim-drop rounded-3xl px-8 py-4 font-display text-4xl font-extrabold text-white" style={{ background: game.color }}>
                  {currentWord}
                </div>
              ) : (
                <div className="pt-6 font-bold text-muted">First word incoming...</div>
              )}
            </div>
          )}

          <div className="mt-6">
            <Ring value={talkTotal - t} max={talkTotal} color={flipped ? "var(--color-ink)" : game.color}>
              <div>
                <div className="font-display text-6xl font-extrabold">{remaining}</div>
                <div className="flex items-center justify-center gap-1 text-sm font-bold text-coral">
                  <span className="anim-wiggle inline-block h-2.5 w-2.5 rounded-full bg-coral" /> recording
                </div>
              </div>
            </Ring>
          </div>
          <div className="mt-4 w-40">
            <Wave level={rec.level} color={game.color} />
          </div>

          {gameId === "word-drop" && dropped.length > 1 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {dropped.slice(0, -1).map((w) => (
                <span key={w} className="chip text-xs">{w}</span>
              ))}
            </div>
          )}

          <button className="btn btn-ghost mt-auto w-full" onClick={finishTalk}>
            {gameId === "hot-seat" ? "Done with this answer" : "I'm done"}
          </button>
        </div>
      )}

      {phase === "working" && (
        <div className="mt-28 flex flex-col items-center text-center">
          <div className="anim-wiggle text-6xl">{game.emoji}</div>
          <p className="mt-6 font-display text-2xl font-extrabold">{working}</p>
        </div>
      )}

      {phase === "result" && result && (
        <div className="mt-6">
          <ResultView r={result} color={game.color} first={first} onAgain={startRound} />
        </div>
      )}

      {phase === "limit" && (
        <div className="anim-pop mt-20 text-center">
          <div className="text-6xl">⏳</div>
          <h2 className="mt-4 text-3xl font-extrabold">That&apos;s today&apos;s free rounds</h2>
          <p className="mt-2 text-muted">Come back tomorrow, or go Premium for unlimited rounds.</p>
          <Link href="/paywall" className="btn btn-primary mt-8 w-full">Go Premium</Link>
          <Link href="/home" className="btn btn-ghost mt-3 w-full">Home</Link>
        </div>
      )}

      {phase === "error" && (
        <div className="mt-20 text-center">
          <div className="text-6xl">😵</div>
          <p className="mt-4 font-bold">{errMsg}</p>
          <button className="btn btn-primary mt-8 w-full" onClick={startRound}>Try again</button>
          <Link href="/home" className="btn btn-ghost mt-3 w-full">Home</Link>
        </div>
      )}
    </div>
  );
}
