"use client";

import { motion } from "motion/react";
import { useEffect } from "react";
import { useSound } from "@/components/fx/Sound";
import { RCircle } from "@/components/sketch/Rough";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";
import { crayon, ink } from "@/lib/palette";

// ── Timer ring ──────────────────────────────────────────────────────

/**
 * Pencil-drawn ring that erases itself as time runs out. The last 5
 * seconds turn red and wobble.
 */
export function TimerRing({
  remaining,
  total,
}: {
  remaining: number;
  total: number;
}) {
  const reduced = useReducedMotionSafe();
  const { tick } = useSound();
  const seconds = Math.ceil(remaining / 1000);
  const urgent = seconds <= 5;

  // One soft tick per second in the last 5 seconds (only if sound is on).
  useEffect(() => {
    if (seconds >= 1 && seconds <= 5) tick();
  }, [seconds, tick]);
  const progress = Math.max(0, Math.min(1, remaining / total));
  return (
    <motion.div
      role="timer"
      aria-label={`${seconds} seconds left`}
      className="relative grid size-16 shrink-0 place-items-center sm:size-20"
      animate={
        urgent && !reduced
          ? { rotate: [0, -4, 4, 0], scale: [1, 1.06, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={
        urgent && !reduced ? { duration: 0.5, repeat: Infinity } : spring
      }
    >
      <svg
        viewBox="0 0 80 80"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <RCircle
          cx={40}
          cy={40}
          d={66}
          seed={700}
          stroke={ink.sketch}
          strokeWidth={1.2}
          roughness={0.8}
        />
        <circle
          cx={40}
          cy={40}
          r={33}
          fill="none"
          stroke={urgent ? crayon.red : ink.graphite}
          strokeWidth={5}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={1 - progress}
          transform="rotate(-90 40 40)"
          style={{
            transition: reduced
              ? "none"
              : "stroke-dashoffset 0.12s linear, stroke 0.3s",
          }}
        />
      </svg>
      <span
        className={cn(
          "relative font-hand text-2xl sm:text-3xl",
          urgent && "text-crayon-red",
        )}
        aria-hidden="true"
      >
        {seconds}
      </span>
    </motion.div>
  );
}
