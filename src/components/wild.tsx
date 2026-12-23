/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites and GIFs */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { catchPokemon } from "@/lib/actions";
import { MAX_DEX, sprite } from "@/lib/partners";
import { QUICK_CATCH } from "@/lib/scene";
import { play } from "@/lib/sfx";
import { BattleWipe } from "./battle-wipe";

const FIRST_AFTER_MS = 2500;
const GAP_MS = [4000, 9000]; // quiet time between visitors
const STAY_MS = 14000; // how long one waits before wandering off

type Visitor = { dex: number; key: number };
/** A ball thrown from Home: in the air and wobbling, then held or broken out of. */
type Throw = "wobble" | "caught" | "fled";
const WOBBLE_MS = 1900;
const RESULT_MS = 2400;

/**
 * Wild Pokémon turn up in the Home scene at random, where an opponent would stand.
 * Tap one to choose: throw a ball from here, which is quick but often fails and scares
 * it off, or battle it, where weakening it first makes the catch much surer.
 */
export function WildPokemon({ balls, caught, names }: { balls: number; caught: number[]; names: string[] }) {
  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [thrown, setThrown] = useState<Throw | null>(null);
  const [note, setNote] = useState("");
  /** Set while a visitor is being chosen or thrown at, so it does not wander off mid-throw. */
  const busy = useRef(false);
  /** The battle being walked into: the screen closes here and opens again on the battle page. */
  const [entering, setEntering] = useState<string | null>(null);
  const router = useRouter();
  const count = useRef<HTMLSpanElement>(null);
  const nameOf = (dex: number) => names[dex - 1] ?? `No. ${dex}`;

  // Spawn loop: wait, show one, wait again.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      // Nothing turns up, or makes a sound, while the scene is folded away.
      if (count.current?.closest("[inert]")) {
        timer = setTimeout(spawn, GAP_MS[0]);
        return;
      }
      setVisitor({ dex: 1 + Math.floor(Math.random() * MAX_DEX), key: Date.now() });
      play("appear");
      const leave = () => {
        if (busy.current) {
          timer = setTimeout(leave, 1500);
          return;
        }
        setVisitor(null);
        setChoosing(false);
        timer = setTimeout(spawn, GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]));
      };
      timer = setTimeout(leave, STAY_MS);
    };
    timer = setTimeout(spawn, FIRST_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  const battle = () => {
    if (!visitor || entering) return;
    play("encounter");
    setEntering(`/battle?wild=${visitor.dex}`);
  };

  const throwBall = () => {
    if (!visitor || thrown) return;
    setChoosing(false);
    setThrown("wobble");
    play("confirm");
    const dex = visitor.dex;
    setTimeout(async () => {
      const held = Math.random() < QUICK_CATCH;
      const result = held ? await catchPokemon(dex) : null;
      const caughtIt = !!result?.ok;
      setThrown(caughtIt ? "caught" : "fled");
      setNote(caughtIt ? `Gotcha! ${nameOf(dex)} was caught!` : (result?.message ?? `${nameOf(dex)} broke free and fled!`));
      play(caughtIt ? "levelUp" : "error");
      setTimeout(() => {
        setThrown(null);
        setNote("");
        setVisitor(null);
        busy.current = false;
        if (caughtIt) router.refresh();
      }, RESULT_MS);
    }, WOBBLE_MS);
  };

  const known = visitor ? caught.includes(visitor.dex) : false;

  return (
    <>
      <span ref={count} className="ball-count" title="Poké Balls: one for every entry you log, minus Pokémon caught">
        <img src={sprite.item("poke-ball")} alt="Poké Balls" width={24} height={24} className="pixel" />×{balls}
      </span>

      {visitor && (
        <div key={visitor.key} className="wild" data-thrown={thrown ?? undefined}>
          {!thrown && (
            <span className="wild-alert" aria-hidden>
              !
            </span>
          )}
          {thrown === "wobble" || thrown === "caught" ? (
            <img src={sprite.item("poke-ball")} alt="" width={30} height={30} className={`pixel sprite ${thrown === "wobble" ? "wobble" : ""}`} />
          ) : (
            <button
              type="button"
              className="wild-sprite"
              data-sfx="none"
              disabled={!!thrown}
              aria-expanded={choosing}
              aria-label={`A wild ${nameOf(visitor.dex)} appeared. Choose what to do.`}
              onClick={() => {
                busy.current = !choosing;
                setChoosing(!choosing);
                play("page");
              }}
            >
              <img src={sprite.pokemon(visitor.dex)} alt="" className="pixel sprite" />
            </button>
          )}
          {note ? (
            <span className="wild-name" role="status">
              {note}
            </span>
          ) : thrown ? (
            <span className="wild-name">…</span>
          ) : choosing ? (
            <span className="wild-choice">
              {!known && (
                <button type="button" data-sfx="none" disabled={balls <= 0} onClick={throwBall} title={balls <= 0 ? "No Poké Balls left: log an entry to earn one" : "Quick, but it flees if the ball fails"}>
                  <img src={sprite.item("poke-ball")} alt="" width={20} height={20} className="pixel" />
                  Throw
                </button>
              )}
              <button type="button" data-sfx="none" onClick={battle}>
                Battle
              </button>
            </span>
          ) : (
            <span className="wild-name">
              {known && <img src={sprite.item("poke-ball")} alt="Already caught" width={20} height={20} className="pixel" />}
              Wild {nameOf(visitor.dex)}
            </span>
          )}
        </div>
      )}
      {entering && <BattleWipe style="blinds" stayCovered onCovered={() => router.push(entering)} />}
    </>
  );
}
