"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((m) => MediaRecorder.isTypeSupported(m));
}

/** Mic recorder with a live input level (0..1) for the waveform. */
export function useRecorder() {
  const [level, setLevel] = useState(0);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  const ensureStream = useCallback(async () => {
    if (streamRef.current) return streamRef.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = s;
      const ctx = new AudioContext();
      ctxRef.current = ctx;
      const src = ctx.createMediaStreamSource(s);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      const tick = () => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
      return s;
    } catch {
      setError("Quip needs your microphone. Allow mic access in your browser and try again.");
      throw new Error("mic-denied");
    }
  }, []);

  const start = useCallback(async () => {
    const s = await ensureStream();
    if (ctxRef.current?.state === "suspended") await ctxRef.current.resume();
    chunksRef.current = [];
    const mime = pickMime();
    const rec = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    rec.start(250);
    recRef.current = rec;
    startedAtRef.current = performance.now();
    setRecording(true);
  }, [ensureStream]);

  /** Seconds since recording started. */
  const elapsed = useCallback(() => (performance.now() - startedAtRef.current) / 1000, []);

  const stop = useCallback(
    () =>
      new Promise<{ blob: Blob; durationS: number }>((resolve) => {
        const rec = recRef.current;
        const durationS = elapsed();
        if (!rec || rec.state === "inactive") return resolve({ blob: new Blob(), durationS: 0 });
        rec.onstop = () => {
          setRecording(false);
          resolve({ blob: new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" }), durationS });
        };
        rec.stop();
      }),
    [elapsed]
  );

  const release = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, []);

  useEffect(() => release, [release]);

  return { start, stop, elapsed, ensureStream, release, level, recording, error };
}
