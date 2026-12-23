"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import transcript from "./transcript.json";

// 95 seconds becomes "1:35".
function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

const barCount = 28;

// Test-call player: real recording, live meter and a transcript that follows the audio.
export function CallPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const meter = useRef<{ context: AudioContext; analyser: AnalyserNode } | null>(null);
  const frame = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [duration, setDuration] = useState(102);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const line = transcript.findLast(item => item.t <= seconds) ?? transcript[0]!;
  const booked = seconds >= 72;

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // The bars follow the real loudness of the recording. Without Web Audio or
  // with reduced motion they stay still and the captions carry the call.
  function startMeter() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (!meter.current) {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.75;
        context.createMediaElementSource(audio.current!).connect(analyser).connect(context.destination);
        meter.current = { context, analyser };
      }
      void meter.current.context.resume();
    } catch {
      return;
    }
    const { analyser } = meter.current;
    const levels = new Uint8Array(analyser.frequencyBinCount);
    cancelAnimationFrame(frame.current);
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      const items = bars.current?.children;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        // Mirror the spectrum so the loudest band sits in the middle.
        const band = levels[Math.abs(i - barCount / 2) + 1] ?? 0;
        (items[i] as HTMLElement).style.transform = `scaleY(${0.08 + (band / 255) * 0.92})`;
      }
      if (!audio.current?.paused) frame.current = requestAnimationFrame(draw);
      else for (const item of items) (item as HTMLElement).style.transform = "";
    };
    frame.current = requestAnimationFrame(draw);
  }

  async function playFrom(time: number) {
    const player = audio.current!;
    setError(false);
    player.currentTime = time;
    startMeter();
    try {
      await player.play();
    } catch {
      setError(true);
    }
  }

  function toggleAudio() {
    const player = audio.current!;
    if (playing) return player.pause();
    void playFrom(player.ended ? 0 : player.currentTime);
  }

  return (
    <div className={playing ? "device playing" : "device"}>
      <div className="device-call">
        <div className="call-top">
          <span className="call-avatar" aria-hidden="true">Н</span>
          <span className="call-who"><b>Нина · Демо Дентал</b><span className="live">{playing ? "На линия" : "Тестово обаждане"}</span></span>
          <time>{clock(seconds)}</time>
        </div>
        <div className="meter" ref={bars} aria-hidden="true">
          {Array.from({ length: barCount }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}
        </div>
        <div className="caption">
          <strong>{line.who === "agent" ? "Нина · CallNine" : "Пациент"}</strong>
          <p key={line.t}>{line.text}</p>
        </div>
        <div className="controls">
          <button className="play" onClick={toggleAudio} aria-label={playing ? "Пауза" : "Пусни записа"}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2Z" />}
            </svg>
          </button>
          <input type="range" min={0} max={duration} step={0.1} value={seconds}
            aria-label="Позиция в записа" aria-valuetext={clock(seconds)}
            style={{ "--progress": `${(seconds / duration) * 100}%` } as CSSProperties}
            onChange={e => { audio.current!.currentTime = Number(e.currentTarget.value); }} />
          <time>{clock(duration)}</time>
        </div>
        <audio ref={audio} src="/audio/test-call.mp3" preload="metadata"
          aria-label="Тестов разговор с Демо Дентал"
          onLoadedMetadata={e => { if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration); }}
          onTimeUpdate={e => setSeconds(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onError={() => setError(true)} />
        {error && <p role="alert" className="call-error">Записът не се зареди. Можете да прочетете разговора по-долу.</p>}
      </div>

      <aside className="device-side" aria-label="Графикът по време на разговора">
        <small>Понеделник, 23 ноември</small>
        <ul className="slots">
          <li className={booked ? "chosen booked" : "chosen"}>
            <b>09:30</b> Преглед · д-р Иванова
            <span>{booked ? "Запазен" : "Свободен"}</span>
          </li>
          <li><b>11:00</b> Преглед · д-р Иванова</li>
          <li><b>12:30</b> Преглед · д-р Иванова</li>
        </ul>
        <p>{booked ? "Часът е в календара. Екипът ще го види сутринта." : "Асистентът предлага свободните часове от графика."}</p>
      </aside>

      <details className="transcript">
        <summary>Текст на разговора</summary>
        <div>
          {transcript.map(item => <button key={item.t} onClick={() => playFrom(item.t)}
            aria-current={item.t === line.t ? "true" : undefined}>
            <time>{clock(item.t)}</time>
            <span><b>{item.who === "agent" ? "Нина" : "Пациент"}</b> {item.text}</span>
          </button>)}
        </div>
      </details>
    </div>
  );
}
