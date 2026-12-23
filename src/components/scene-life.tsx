/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites */
"use client";

// What makes the Home scene move: the sky by the hour, the weather by the month, a
// partner that wanders and reacts, and team members strolling past. Each piece is a
// small set of states that always falls back to standing still, as desktop pets do.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { sprite } from "@/lib/partners";
import { skyAt, type Sky as SkyName, type Weather } from "@/lib/scene";
import { cry, play } from "@/lib/sfx";
import type { Kind } from "@/lib/types";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const between = (low: number, high: number) => low + Math.random() * (high - low);

/** The sky and the weather, laid over the backdrop and under the sprites. */
export function Sky({ weather }: { weather: Weather }) {
  // The hour is the visitor's, so it is only known in the browser.
  const [sky, setSky] = useState<SkyName>("day");
  useEffect(() => {
    const read = () => setSky(skyAt(new Date().getHours()));
    read();
    const timer = setInterval(read, 5 * 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="sky" data-sky={sky} data-weather={weather} aria-hidden>
      {sky === "night" && <span className="sky-stars" />}
      {weather !== "clear" && <span className="sky-rain" />}
      {weather === "storm" && <span className="sky-flash" />}
    </div>
  );
}

const HOME = 34; // where the partner stands, as a share of the scene's width
const RANGE: [number, number] = [24, 50];
const STEP_MS = 1800;
const TREAT_ITEMS = ["oran-berry", "pecha-berry", "sitrus-berry", "rare-candy", "poke-doll"];

/** What the partner shows over its head when an entry has just been saved. */
const REACTION: Record<Kind, { mark: string; tone: string }> = {
  expense: { mark: "!", tone: "var(--red)" },
  income: { mark: "♪", tone: "var(--green)" },
  saving: { mark: "★", tone: "var(--gold)" },
};

/**
 * The partner's spot in the scene. It stands, now and then walks a few steps and turns
 * to face the way it is going, and comes over when a treat lands. A partner that has
 * fainted stays where it is.
 */
export function Wander({
  dex,
  resting,
  react,
  children,
}: {
  dex: number;
  /** Fainted: no walking, no treats. */
  resting: boolean;
  /** The kind of entry just saved, for a reaction as the page opens. */
  react?: Kind;
  children: ReactNode;
}) {
  const [x, setX] = useState(HOME);
  const [facing, setFacing] = useState<1 | -1>(1); // 1 faces the far side of the scene
  const [walking, setWalking] = useState(false);
  const [treat, setTreat] = useState<{ x: number; item: string; key: number } | null>(null);
  const [mark, setMark] = useState<{ text: string; tone: string; key: number } | null>(react ? { ...REACTION[react], text: REACTION[react].mark, key: 0 } : null);
  const at = useRef(HOME);
  const box = useRef<HTMLDivElement>(null);
  const folded = () => !!box.current?.closest("[inert]");

  const walkTo = (to: number, then?: () => void) => {
    setFacing(to >= at.current ? 1 : -1);
    setWalking(true);
    setX(to);
    at.current = to;
    return setTimeout(() => {
      setWalking(false);
      setFacing(1);
      then?.();
    }, STEP_MS);
  };

  // The reaction to a saved entry clears itself.
  useEffect(() => {
    if (!mark) return;
    const timer = setTimeout(() => setMark(null), 2600);
    return () => clearTimeout(timer);
  }, [mark]);

  // Wandering: stand a while, walk a few steps, stand again.
  useEffect(() => {
    if (resting || still()) return;
    let timer: ReturnType<typeof setTimeout>;
    const idle = () => {
      timer = setTimeout(() => {
        if (folded() || document.hidden) return idle();
        timer = walkTo(between(...RANGE), idle);
      }, between(5000, 11000));
    };
    idle();
    return () => clearTimeout(timer);
  }, [resting]);

  // Treats: one lands on the ground now and then and waits to be given.
  useEffect(() => {
    if (resting) return;
    let timer: ReturnType<typeof setTimeout>;
    const drop = () => {
      timer = setTimeout(
        () => {
          if (!folded() && !document.hidden) setTreat({ x: between(...RANGE), item: TREAT_ITEMS[Math.floor(Math.random() * TREAT_ITEMS.length)], key: Date.now() });
          drop();
        },
        between(35000, 80000),
      );
    };
    drop();
    return () => clearTimeout(timer);
  }, [resting]);

  const give = () => {
    if (!treat) return;
    const eat = () => {
      setTreat(null);
      setMark({ text: "♥", tone: "var(--red)", key: Date.now() });
      play("pet");
      cry(dex);
    };
    if (still()) eat();
    else walkTo(treat.x, eat);
  };

  return (
    <>
      <div
        ref={box}
        className="scene-partner"
        data-walking={walking || undefined}
        style={{ left: `${x}%`, "--facing": facing, "--step": `${STEP_MS}ms` } as CSSProperties}
      >
        {children}
        {mark && (
          <span key={mark.key} className="scene-mark" style={{ color: mark.tone }} aria-hidden>
            {mark.text}
          </span>
        )}
      </div>
      {treat && (
        <button key={treat.key} type="button" className="scene-treat" style={{ left: `${treat.x}%` }} data-sfx="none" onClick={give} aria-label="Give your partner the treat">
          <img src={sprite.item(treat.item)} alt="" width={30} height={30} className="pixel" />
        </button>
      )}
    </>
  );
}

/** Team members strolling along the far side of the scene, each at its own pace. */
export function TeamWalkers({ team }: { team: number[] }) {
  return (
    <>
      {team.slice(0, 3).map((dex, i) => (
        <img
          key={dex}
          src={sprite.icon(dex)}
          alt=""
          className="pixel scene-walker"
          style={{ animationDuration: `${38 + i * 13}s`, animationDelay: `${-i * 17}s`, bottom: `${30 + i * 4}%` }}
        />
      ))}
    </>
  );
}
