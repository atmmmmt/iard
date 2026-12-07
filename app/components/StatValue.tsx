"use client";

import { CountUp } from "./CountUp";

/** "25K+" animates 0→25 then shows "K+"; text without a leading number is shown as-is. */
export function StatValue({ text }: { text: string }) {
  const match = /^(\d+)(.*)$/.exec(text.trim());
  if (!match) return <strong className="stat-number">{text}</strong>;
  return <CountUp value={Number(match[1])} suffix={match[2]} />;
}
