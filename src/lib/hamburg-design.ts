// "Seekarte": the design system of /hamburg, modelled on German nautical
// charts. This file is the single source of truth: the CSS variables, the
// Mapbox style and the map symbols are all derived from it.
import type { Category } from "./hamburg.ts";

export type ChartTheme = "light" | "dark";

export interface Palette {
  land: string;      // chart buff
  town: string;      // built-up areas
  green: string;     // woods and parks
  water: string;
  shallow: string;   // band along the shore
  paper: string;     // panels
  ink: string;       // text, coastline
  inkSoft: string;   // secondary text
  line: string;      // rules and borders
  magenta: string;   // selection, focus, links — nothing else
  onMagenta: string;
  staff: string;     // tide gauge board
  staffMark: string;
  category: Record<Category, string>;
}

export const PALETTE: Record<ChartTheme, Palette> = {
  // Tag
  light: {
    land: "#f3dc93",
    town: "#e6c774",
    green: "#cfd48c",
    water: "#b9dce6",
    shallow: "#dcf0f2",
    paper: "#f8fcfc",
    ink: "#12283b",
    inkSoft: "#456072",
    line: "#a9c3cc",
    magenta: "#a5125c",
    onMagenta: "#ffffff",
    staff: "#ffd23f",
    staffMark: "#12283b",
    category: {
      bunker: "#33414f",
      museum: "#08608a",
      bundeswehr: "#2f6b34",
      historisch: "#a03f12",
      gedenkort: "#69348c",
    },
  },
  // Nacht: dimmed like a ship's bridge display
  dark: {
    land: "#29291b",
    town: "#3a3822",
    green: "#223021",
    water: "#0c2939",
    shallow: "#143a4c",
    paper: "#0d2230",
    ink: "#f0e6bd",
    inkSoft: "#a9b8a8",
    line: "#31505f",
    magenta: "#ff8fc4",
    onMagenta: "#2b0719",
    staff: "#d9a92b",
    staffMark: "#0d2230",
    category: {
      bunker: "#d3d9dc",
      museum: "#6cc6ee",
      bundeswehr: "#93cf7c",
      historisch: "#f59a62",
      gedenkort: "#cfa3ee",
    },
  },
};

// Symbols on a 24×24 grid, filled with the even-odd rule. Shape alone
// identifies the category, so colour is never the only cue.
export const SYMBOLS: Record<Category, string> = {
  bunker: "M3 5h18v14H3zM7 10h10v3H7z",
  museum: "M12 2.5 22 20.5H2z",
  bundeswehr: "M12 1.5 22.5 12 12 22.5 1.5 12z",
  // Ground plan of a bastion fort, like Hamburg's Sternschanze
  historisch: "M2 2l7 3.5h6L22 2l-3.5 7v6L22 22l-7-3.5H9L2 22l3.5-7V9z",
  gedenkort: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z",
};

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function vars(p: Palette): string {
  const { category, ...rest } = p;
  return [
    ...Object.entries(rest).map(([k, v]) => `--${kebab(k)}:${v}`),
    ...Object.entries(category).map(([k, v]) => `--cat-${k}:${v}`),
  ].join(";");
}

export function paletteCss(): string {
  return `.seekarte{${vars(PALETTE.dark)}}:root[data-theme="light"] .seekarte{${vars(PALETTE.light)}}`;
}

// WCAG contrast ratio of two #rrggbb colours.
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
