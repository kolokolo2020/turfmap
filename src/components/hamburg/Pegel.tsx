"use client";

import type { CSSProperties } from "react";
import { MIN_YEAR } from "@/lib/hamburg";
import type { Site } from "@/lib/hamburg";

interface Props {
  sites: Pick<Site, "id" | "from" | "category">[];
  year: number;
  maxYear: number;
  onChange: (year: number) => void;
}

const DECADES = [1900, 1920, 1940, 1960, 1980, 2000];

// Time slider as a tide gauge: the water rises to the chosen year. Marks
// beside the board show when each site came into being.
export default function Pegel({ sites, year, maxYear, onChange }: Props) {
  const at = (y: number) => ((y - MIN_YEAR) / (maxYear - MIN_YEAR)) * 100;
  const text = year >= maxYear ? "heute" : String(year);
  return (
    <div className="sk-pegel" data-full={year >= maxYear} style={{ "--level": `${at(year)}%`, "--n": at(year) / 100, "--decade": `${1000 / (maxYear - MIN_YEAR)}%` } as CSSProperties}>
      <div className="sk-pegel-water" aria-hidden="true" />
      <div className="sk-pegel-board" aria-hidden="true">
        {DECADES.map((y) => (
          <span key={y} className="sk-pegel-year" style={{ "--at": `${at(y)}%` } as CSSProperties}>{y}</span>
        ))}
      </div>
      <div className="sk-pegel-marks" aria-hidden="true">
        {sites.filter((s) => s.from >= MIN_YEAR).map((s) => (
          <i key={s.id} className="sk-pegel-mark" data-past={s.from <= year}
            style={{ "--at": `${at(s.from)}%`, background: `var(--cat-${s.category})` } as CSSProperties} />
        ))}
      </div>
      <input
        type="range"
        min={MIN_YEAR}
        max={maxYear}
        value={year}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Entstanden bis"
        aria-valuetext={text}
      />
      <output className="sk-pegel-level" aria-hidden="true">{text}</output>
    </div>
  );
}
