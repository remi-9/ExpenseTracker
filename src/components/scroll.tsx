"use client";

// A box that scrolls with a scrollbar drawn in the app's own style: a framed track, a
// thumb bevelled like a button and an arrow cap at each end. The browser's own bar is
// hidden, so it looks the same in every browser and on phones. Scrolling itself is still
// the browser's: wheel, touch and keys work as anywhere else, and the drawn bar adds
// dragging, clicking the track and the caps.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

const MIN_THUMB = 28; // px, so a long list still leaves something to grab
const CAP_STEP = 64; // px a cap moves the list

export function Scroll({ className = "", label, children }: { className?: string; /** What scrolls, for keyboard and screen reader users. */ label: string; children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  /** The thumb's size and place along the track, as shares of it. Null when everything fits. */
  const [thumb, setThumb] = useState<{ size: number; at: number } | null>(null);

  const measure = useCallback(() => {
    const el = view.current;
    if (!el) return;
    const room = el.scrollHeight - el.clientHeight;
    if (room <= 1) return setThumb(null);
    const rail = track.current?.clientHeight || el.clientHeight;
    const size = Math.max(MIN_THUMB / rail, el.clientHeight / el.scrollHeight);
    setThumb({ size, at: (el.scrollTop / room) * (1 - size) });
  }, []);

  useEffect(() => {
    const el = view.current!;
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    for (const child of el.children) resized.observe(child);
    // Rows added or removed change the height without resizing the box.
    const changed = new MutationObserver(measure);
    changed.observe(el, { childList: true, subtree: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, [measure]);

  // The track appears with the thumb, so the first measure cannot know its height.
  const shown = thumb !== null;
  useEffect(() => {
    if (shown) measure();
  }, [shown, measure]);

  /** Drag the thumb: the list follows the pointer in proportion. */
  const drag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = view.current!;
    const rail = track.current!.clientHeight;
    const from = { y: event.clientY, top: el.scrollTop };
    const perPixel = (el.scrollHeight - el.clientHeight) / (rail * (1 - (thumb?.size ?? 0)) || 1);
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => (el.scrollTop = from.top + (e.clientY - from.y) * perPixel);
    const stop = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", stop);
      target.removeEventListener("pointercancel", stop);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", stop);
    target.addEventListener("pointercancel", stop);
    event.preventDefault();
    event.stopPropagation();
  };

  /** A click on the track, clear of the thumb, moves a page that way. */
  const page = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = view.current!;
    const box = event.currentTarget.getBoundingClientRect();
    const clicked = (event.clientY - box.top) / box.height;
    el.scrollBy({ top: (clicked < (thumb?.at ?? 0) ? -1 : 1) * el.clientHeight * 0.9 });
  };
  const nudge = (way: 1 | -1) => view.current?.scrollBy({ top: way * CAP_STEP });

  return (
    <div className={`scroll ${className}`} data-scrolls={shown || undefined}>
      {/* Focusable only when there is something to scroll, so the keys can reach it. */}
      <div ref={view} className="scroll-view" onScroll={measure} tabIndex={shown ? 0 : undefined} role={shown ? "group" : undefined} aria-label={shown ? label : undefined}>
        {children}
      </div>
      {thumb && (
        <div className="scroll-bar" aria-hidden>
          <button type="button" className="scroll-cap" data-way="up" data-sfx="none" tabIndex={-1} onClick={() => nudge(-1)} />
          <div ref={track} className="scroll-track" onPointerDown={page}>
            <div className="scroll-thumb" style={{ top: `${thumb.at * 100}%`, height: `${thumb.size * 100}%` }} onPointerDown={drag} />
          </div>
          <button type="button" className="scroll-cap" data-way="down" data-sfx="none" tabIndex={-1} onClick={() => nudge(1)} />
        </div>
      )}
    </div>
  );
}
