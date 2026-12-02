"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { textPace } from "@/lib/options";

/** How long the box stays once its text has finished typing. */
const LINGER_MS = 8000;
/** At least this long is left after the pointer or focus moves away. */
const RESUME_MS = 3000;
/** Matches the Typewriter's pace (typewriter.tsx). */
const MS_PER_CHARACTER = 22;
/** Matches .closing in globals.css. */
const FADE_MS = 400;

/**
 * A box that closes itself a while after its text has typed out, fading away and
 * taking its parameters out of the address so a reload does not bring it back.
 * It waits while the pointer is over it, keyboard focus is in it, or the tab is
 * hidden, so Edit and Undo stay in reach for as long as they are wanted. Focus left
 * by a click does not hold it, or clicking the text to finish it would keep it open.
 */
export function AutoClose({
  text,
  drop,
  label,
  className,
  children,
}: {
  /** The text being typed, to know how long typing takes. */
  text: string;
  /** Address parameters that open the box, removed when it closes. */
  drop: string[];
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<"open" | "closing" | "closed">("open");
  const box = useRef<HTMLElement>(null);
  const dropped = useRef(drop);

  useEffect(() => {
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let left = (instant ? 0 : text.length * MS_PER_CHARACTER * textPace()) + LINGER_MS;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const close = () => {
      setState("closing");
      timer = setTimeout(
        () => {
          setState("closed");
          const url = new URL(location.href);
          dropped.current.forEach((name) => url.searchParams.delete(name));
          history.replaceState(history.state, "", url);
        },
        instant ? 0 : FADE_MS,
      );
    };
    const run = () => {
      clearTimeout(timer);
      started = Date.now();
      timer = setTimeout(close, left);
    };
    const held = () => !!box.current?.matches(":hover") || !!box.current?.querySelector(":focus-visible") || document.hidden;
    const pause = () => {
      if (!started) return;
      clearTimeout(timer);
      left = Math.max(RESUME_MS, left - (Date.now() - started));
      started = 0;
    };
    const resume = () => {
      if (!started && !held()) run();
    };

    const el = box.current!;
    el.addEventListener("pointerenter", pause);
    const focus = (e: FocusEvent) => (e.target as Element).matches(":focus-visible") && pause();
    el.addEventListener("focusin", focus);
    el.addEventListener("pointerleave", resume);
    // Focus moving to another element inside the box is not leaving it.
    const blur = (e: FocusEvent) => !el.contains(e.relatedTarget as Node | null) && setTimeout(resume);
    el.addEventListener("focusout", blur);
    const visibility = () => (document.hidden ? pause() : resume());
    document.addEventListener("visibilitychange", visibility);
    if (!held()) run();
    return () => {
      clearTimeout(timer);
      el.removeEventListener("pointerenter", pause);
      el.removeEventListener("focusin", focus);
      el.removeEventListener("pointerleave", resume);
      el.removeEventListener("focusout", blur);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [text]);

  if (state === "closed") return null;
  return (
    <section ref={box} className={`${className ?? ""}${state === "closing" ? " closing" : ""}`} aria-label={label}>
      {children}
    </section>
  );
}
