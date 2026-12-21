"use client";
import { useEffect, useRef, type ElementType, type ReactNode } from "react";

// Fades and lifts its content into view the first time it scrolls on screen (styles in system.css).
export default function Reveal({ children, as: Tag = "div", delay = 0, className = "" }:
  { children: ReactNode; as?: ElementType; delay?: number; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { el.classList.add("is-in"); seen.disconnect(); }
    }, { rootMargin: "0px 0px -10% 0px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return <Tag ref={ref} className={`ds-reveal ${className}`} style={{ ["--ds-delay" as string]: `${delay}ms` }}>{children}</Tag>;
}
