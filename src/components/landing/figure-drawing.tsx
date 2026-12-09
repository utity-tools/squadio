"use client";

import { motion, useInView } from "motion/react";

import { useId, useRef } from "react";

import { EASE, useReducedMotion } from "./landing-motion";
import { SPARK_STOPS } from "./spark";

// The three figures under the statement: isometric line drawings that trace themselves in the
// spark when they come into view, and show drawn with reduced motion. Decoration: aria-hidden.

const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);
const iso = (x: number, y: number, z: number) => [(x - y) * COS, (x + y) * SIN - z] as const;
const pts = (list: (readonly [number, number])[]) =>
  list.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

type Ink = { gradient: string; playing: boolean };

/** One stroke of spark over a face, drawn from nothing when the figure plays. */
function Trace({ points, ink, order }: { points: string; ink: Ink; order: number }) {
  return (
    <motion.polygon
      points={points}
      fill="none"
      stroke={`url(#${ink.gradient})`}
      strokeWidth={1.1}
      strokeLinejoin="round"
      initial={false}
      animate={{ pathLength: ink.playing ? 1 : 0, opacity: ink.playing ? 1 : 0 }}
      transition={{ duration: 0.9, ease: EASE, delay: ink.playing ? order * 0.12 : 0 }}
    />
  );
}

/**
 * A box's three visible faces, filled with the stage so the ones behind are hidden; each face
 * carries its trace, so a box in front hides the traces behind it too.
 */
function Box({
  x,
  y,
  z,
  w,
  d,
  h,
  dashed = false,
  ink,
  order,
}: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  dashed?: boolean;
  ink: Ink;
  order: number;
}) {
  const faces = [
    [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)],
    [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)],
    [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)],
  ].map(pts);
  return (
    <g>
      {faces.map((points) => (
        <g key={points}>
          <polygon
            points={points}
            className="fill-stage"
            stroke="currentColor"
            strokeWidth={0.9}
            strokeLinejoin="round"
            strokeDasharray={dashed ? "1.5 2.5" : undefined}
          />
          <Trace points={points} ink={ink} order={order} />
        </g>
      ))}
    </g>
  );
}

/** 1: stacked layers, by category; 2: a cross of boxes, the live engine; 3: rising bars, margin. */
export function FigureDrawing({ kind }: { kind: 1 | 2 | 3 }) {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { amount: 0.6, once: true });
  const gradient = `spark-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const ink: Ink = { gradient, playing: Boolean(reduce) || inView };
  return (
    <svg
      ref={ref}
      aria-hidden
      viewBox="-150 -150 300 260"
      className="h-auto w-full max-w-[17rem] text-stage-unlit"
    >
      <defs>
        <linearGradient
          id={gradient}
          gradientUnits="userSpaceOnUse"
          x1={-110}
          y1={0}
          x2={110}
          y2={0}
        >
          {SPARK_STOPS.map((color, n) => (
            <stop key={color} offset={n / (SPARK_STOPS.length - 1)} style={{ stopColor: color }} />
          ))}
        </linearGradient>
      </defs>
      {kind === 1 &&
        [0, 1, 2, 3].map((n) => (
          <Box
            key={n}
            x={-60}
            y={-60}
            z={n * 22}
            w={120}
            d={120}
            h={10}
            dashed={n < 3}
            ink={ink}
            order={n}
          />
        ))}
      {kind === 1 &&
        [0, 1, 2, 3, 4, 5].map((n) => {
          const [a, b] = iso(-40, -30 + n * 12, 76);
          const [c, e] = iso(40, -30 + n * 12, 76);
          return (
            <motion.line
              key={n}
              x1={a}
              y1={b}
              x2={c}
              y2={e}
              stroke={`url(#${gradient})`}
              strokeWidth={0.8}
              initial={false}
              animate={{ pathLength: ink.playing ? 1 : 0 }}
              transition={{ duration: 0.5, ease: EASE, delay: ink.playing ? 0.6 + n * 0.08 : 0 }}
            />
          );
        })}
      {kind === 2 && (
        <>
          <Box x={-25} y={-95} z={40} w={50} d={50} h={50} ink={ink} order={0} />
          <Box x={-95} y={-25} z={0} w={50} d={50} h={50} dashed ink={ink} order={1} />
          <Box x={-25} y={-25} z={0} w={50} d={50} h={50} ink={ink} order={2} />
          <Box x={45} y={-25} z={0} w={50} d={50} h={50} dashed ink={ink} order={3} />
          <Box x={-25} y={45} z={0} w={50} d={50} h={50} ink={ink} order={4} />
        </>
      )}
      {kind === 3 &&
        [14, 22, 30, 42, 56, 74, 96, 120].map((h, n) => (
          <Box
            key={n}
            x={-80 + n * 18}
            y={-10}
            z={-30}
            w={12}
            d={60}
            h={h}
            dashed={n < 4}
            ink={ink}
            order={n * 0.6}
          />
        ))}
    </svg>
  );
}
