import type { ReactNode } from "react";
import type { Category } from "@/lib/hamburg";

const HATCH = "url(#sk-hatch)";
const tree = (x: number, h: number) => (
  <path key={x} d={`M${x} 150V${150 - h * 0.3}M${x} ${150 - h}c-9 ${h * 0.25}-9 ${h * 0.6} 0 ${h * 0.75}c9-${h * 0.15} 9-${h * 0.5} 0-${h * 0.75}z`} fill="var(--green)" />
);

// Types of place, never a specific one: the caption in SitePanel says so.
const VIEWS: Record<Category, ReactNode> = {
  bunker: (
    <>
      {tree(52, 40)}{tree(74, 54)}{tree(322, 46)}
      <path d="M118 150V62h136v88z" fill="var(--paper)" />
      <path d="M206 62h48v88h-48z" fill={HATCH} />
      <path d="M108 62V48h156v14zM130 48V36h30v12M212 48V36h30v12" fill="var(--paper)" />
      <path d="M140 80h16v7h-16zM178 80h16v7h-16zM140 106h16v7h-16zM178 106h16v7h-16zM160 150v-24h22v24z" fill="var(--sign)" />
    </>
  ),
  museum: (
    <>
      {tree(48, 48)}{tree(326, 52)}
      <path d="M92 150V92h188v58z" fill="var(--paper)" />
      <path d="M80 92 186 46l106 46z" fill="var(--paper)" />
      <path d="M112 86 186 54l74 32z" fill={HATCH} />
      <path d="M108 98h12v52h-12zM140 98h12v52h-12zM220 98h12v52h-12zM252 98h12v52h-12z" fill="var(--shallow)" />
      <path d="M170 150v-40h32v40z" fill="var(--sign)" />
      <path d="M186 46V20m0 0h26l-7 7 7 7h-26" fill="var(--sign)" />
    </>
  ),
  bundeswehr: (
    <>
      {tree(40, 62)}{tree(64, 46)}{tree(300, 56)}{tree(326, 68)}{tree(350, 44)}
      <path d="M108 150v-44h62v44z" fill="var(--paper)" />
      <path d="M100 106l12-20h54l12 20z" fill={HATCH} />
      <path d="M120 118h16v14h-16zM146 118h14v32h-14z" fill="var(--sign)" />
      <path d="M182 150v-26h8v26zM190 128h84v6h-84zM270 150v-22" fill="var(--paper)" />
      <path d="M204 128h14v6h-14zM232 128h14v6h-14z" fill="var(--sign)" />
    </>
  ),
  historisch: (
    <>
      {tree(34, 38)}{tree(338, 44)}
      <path d="M58 150 84 112h204l26 38z" fill="var(--green)" />
      <path d="M58 150 84 112h26l-18 38zM288 112l26 38h-34l-18-38z" fill={HATCH} />
      <path d="M126 112V74h36v38M214 112V74h36v38" fill="var(--paper)" />
      <path d="M162 112V58h52v54z" fill="var(--paper)" />
      <path d="M156 58l32-28 32 28z" fill={HATCH} />
      <path d="M120 74l24-14 24 14M208 74l24-14 24 14" fill="var(--paper)" />
      <path d="M176 150v-34a12 12 0 0 1 24 0v34zM182 72h12v14h-12z" fill="var(--sign)" />
    </>
  ),
  gedenkort: (
    <>
      {tree(56, 74)}{tree(84, 88)}{tree(112, 78)}{tree(264, 78)}{tree(292, 88)}{tree(320, 74)}
      <path d="M152 150v-8h72v8zM162 142v-8h52v8z" fill="var(--paper)" />
      <path d="M174 134 178 44h20l4 90z" fill="var(--paper)" />
      <path d="M190 134V44h8l4 90z" fill={HATCH} />
      <path d="M188 128a9 9 0 1 0 .1 0zm0 5a4 4 0 1 1-.1 0z" fillRule="evenodd" fill="var(--sign)" transform="translate(0 -2)" />
    </>
  ),
};

// A view of the coast as old charts printed them along the margin. Stands in
// for sites without a photo.
export default function Vertonung({ category }: { category: Category }) {
  return (
    <svg className="sk-view" viewBox="0 0 372 210" preserveAspectRatio="xMidYMin slice" aria-hidden="true" style={{ "--sign": `var(--cat-${category})` } as React.CSSProperties}>
      <defs>
        <pattern id="sk-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="var(--paper)" />
          <path d="M0 0v4" stroke="var(--ink)" strokeWidth="1.6" />
        </pattern>
      </defs>
      <path d="M0 0h372v150H0z" fill="var(--shallow)" />
      <path d="M0 150h372v60H0z" fill="var(--water)" />
      <g stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" fill="none">
        <path d="M0 140c40-10 84-6 120-10s96-6 140 0 78 2 112 8v12H0z" fill="var(--land)" strokeWidth="1" />
        {VIEWS[category]}
        <path d="M0 150h372" strokeWidth="2" />
        <path d="M24 160h70M130 160h104M262 160h84M58 169h92M190 169h76M300 169h50M96 178h58M196 178h92M140 187h70M178 196h40" strokeWidth="1" />
      </g>
    </svg>
  );
}
