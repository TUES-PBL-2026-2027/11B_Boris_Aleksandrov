"use client";

import { useEffect, useRef } from "react";

// The official site's starting value is illustrative. Only this browser's clicks are added.
const initialCount = 321423;

export default function RingWord() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const button = element.parentElement!;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let disposed = false;

    async function prepare() {
      await document.fonts.load("700 100px Commissioner");
      if (disposed || !ctx) return;

      // Sample the letters once, then draw only the squares touched by the text.
      ctx.font = "700 450px Commissioner";
      const width = ctx.measureText("callnine").width;
      ctx.scale(1480 / width, 1);
      ctx.fillText("callnine", 0, 360);
      ctx.resetTransform();
      const pixels = ctx.getImageData(0, 0, 1500, 380).data;
      const dots: {x:number; y:number}[] = [];
      for (let y = 4; y < 380; y += 7) {
        for (let x = 4; x < 1500; x += 7) {
          if (pixels[(y * 1500 + x) * 4 + 3]! > 128) dots.push({x, y});
        }
      }

      function draw(origin: number, radius: number) {
        ctx!.clearRect(0, 0, 1500, 380);
        for (const {x, y} of dots) {
          const distance = Math.hypot(x - origin, y - 190);
          const wave = Math.max(0, 1 - Math.abs(distance - radius) / 140);
          ctx!.fillStyle = wave > 0 ? "#d81b56" : "#d2d2d7";
          const size = y < 260 ? 6 : 6 - (y - 260) / 28;
          ctx!.fillRect(x, y - wave * 26, size, size);
        }
      }
      draw(0, -200);
      button.onclick = event => {
        clicks++;
        updateLabel();
        try { localStorage.setItem("callnine-rings", String(clicks)); } catch {}
        cancelAnimationFrame(frame);
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const origin = event.detail ? event.offsetX * 1500 / element.clientWidth : 750;
        const start = performance.now();
        function animate(now: number) {
          const radius = (now - start) * 1.6;
          draw(origin, radius);
          if (radius < 1700) frame = requestAnimationFrame(animate);
        }
        frame = requestAnimationFrame(animate);
      };
    }

    let clicks = 0;
    function updateLabel() {
      label.current!.textContent = (initialCount + clicks).toLocaleString("en-GB");
    }
    try {
      const saved = Number(localStorage.getItem("callnine-rings"));
      if (Number.isSafeInteger(saved) && saved > 0) clicks = saved;
    } catch { /* The counter still works in memory. */ }
    updateLabel();
    void prepare();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      button.onclick = null;
    };
  }, []);

  return <div className="ring-word">
    <p aria-live="polite">Линията е звъняла <b ref={label}>321,423</b> пъти <small>· демо брояч</small></p>
    <button aria-label="Позвънете на виртуалната линия на CallNine">
      <canvas ref={canvas} width="1500" height="380" />
    </button>
  </div>;
}
