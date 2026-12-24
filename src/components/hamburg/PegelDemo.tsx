"use client";

import { useState } from "react";
import { SITES } from "@/data/hamburg/sites";
import Pegel from "./Pegel";

// Must match between server and browser, so not the live year.
const MAX = 2026;

export default function PegelDemo() {
  const [year, setYear] = useState(1962);
  return (
    <div className="sk-pegel-demo">
      <Pegel sites={SITES} year={year} maxYear={MAX} onChange={setYear} />
    </div>
  );
}
