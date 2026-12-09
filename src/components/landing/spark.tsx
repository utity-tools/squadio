"use client";

import {
  type MotionValue,
  motion,
  useInView,
  useMotionTemplate,
  useScroll,
  useTransform,
} from "motion/react";
import { type ReactNode, useRef } from "react";

import { cn } from "@/lib/utils";

import { useReducedMotion } from "./landing-motion";

// The spark (ADR 0018): the brand's periwinkle running to violet and a pale pink. It colours a
// lead's key words, sweeps a lead once and lights the statement word by word.

export const SPARK_STOPS = [
  "var(--color-spark-from)",
  "var(--color-spark-via)",
  "var(--color-spark-to)",
] as const;
export const SPARK = `linear-gradient(90deg, ${SPARK_STOPS[0]}, ${SPARK_STOPS[1]} 45%, ${SPARK_STOPS[2]})`;

/** Words in the spark, for a lead's key phrase. */
export function Key({ children }: { children: ReactNode }) {
  return (
    <span
      className="[box-decoration-break:clone] bg-clip-text text-transparent [-webkit-box-decoration-break:clone]"
      style={{ backgroundImage: SPARK }}
    >
      {children}
    </span>
  );
}

/**
 * A lead that a band of spark sweeps once, left to right, when it comes into view; its key
 * phrases keep the spark. With reduced motion it shows its end state.
 */
export function SparkLead({
  children,
  color,
  className,
}: {
  children: ReactNode;
  /** The lead's own grey, a CSS colour, which the sweep leaves behind. */
  color: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { amount: 0.8, once: true });
  const band = `linear-gradient(100deg, ${color} 0%, ${color} 40%, ${SPARK_STOPS[0]} 46%, ${SPARK_STOPS[1]} 50%, ${SPARK_STOPS[2]} 54%, ${color} 60%, ${color} 100%)`;
  return (
    <motion.p
      ref={ref}
      className={cn("bg-clip-text text-transparent", className)}
      style={{ backgroundImage: band, backgroundSize: "260% 100%" }}
      initial={false}
      animate={{ backgroundPosition: inView || reduce ? "0% 0%" : "100% 0%" }}
      transition={{ duration: reduce ? 0 : 1.6, ease: [0.4, 0, 0.2, 1], delay: 0.15 }}
    >
      {children}
    </motion.p>
  );
}

/**
 * The statement's second half: each word lights up as the page scrolls, the spark first and white
 * after it, the words ahead still dim. Each word is real text whose colour runs from the dim grey
 * to white; the spark is drawn over it as generated content, so copying the sentence or reading it
 * aloud gives each word once. With reduced motion every word is white.
 */
export function ScrollWords({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.4"] });
  const words = text.split(" ");
  if (reduce) return <span ref={ref}>{text}</span>;
  return (
    <span ref={ref}>
      {words.map((word, n) => (
        <Word
          key={n}
          word={n < words.length - 1 ? `${word} ` : word}
          progress={scrollYProgress}
          // Each word lights over three slots after its own, so the last one ends white.
          from={n / (words.length + 3)}
          to={(n + 1) / (words.length + 3)}
        />
      ))}
    </span>
  );
}

function Word({
  word,
  progress,
  from,
  to,
}: {
  word: string;
  progress: MotionValue<number>;
  from: number;
  to: number;
}) {
  const span = to - from;
  const spark = useTransform(progress, [from - span, from + span, to + span * 2], [0, 1, 0]);
  const lit = useTransform(progress, [from + span, to + span * 2], [0, 100]);
  const color = useMotionTemplate`color-mix(in oklab, var(--color-stage-ink) ${lit}%, var(--color-stage-unlit))`;
  return (
    <motion.span className="relative" style={{ color }}>
      {word}
      <motion.span
        aria-hidden
        data-word={word}
        className="pointer-events-none absolute inset-0 bg-clip-text whitespace-pre text-transparent select-none before:content-[attr(data-word)]"
        style={{ backgroundImage: SPARK, opacity: spark }}
      />
    </motion.span>
  );
}
