import type { NextRequest } from "next/server";
import { cellBBox } from "@/lib/infra/geo";
import { buildQuery, parseOverpass, type OverpassResponse } from "@/lib/infra/overpass";

// Infrastructure barely changes, so one Overpass call per grid cell per day is plenty.
const ONE_DAY = 60 * 60 * 24;
const OVERPASS_URL = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";

/**
 * GET /api/infra?cell=133_525
 *
 * Takes a fixed grid cell rather than an arbitrary bounding box: the set of
 * possible URLs stays small, so the CDN and Next's data cache actually hit,
 * and nobody can ask Overpass for a whole country through us.
 */
export async function GET(request: NextRequest) {
  const cell = request.nextUrl.searchParams.get("cell") ?? "";
  const m = cell.match(/^(-?\d{1,4})_(-?\d{1,3})$/);
  if (!m) return Response.json({ error: "cell must look like 133_525" }, { status: 400 });
  const x = Number(m[1]);
  const y = Number(m[2]);
  if (x < -1800 || x > 1799 || y < -900 || y > 899) {
    return Response.json({ error: "cell out of range" }, { status: 400 });
  }

  const query = buildQuery(cellBBox(x, y));
  let res: Response;
  try {
    res = await fetch(`${OVERPASS_URL}?data=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "infra-radar-prototype/0.1" },
      signal: AbortSignal.timeout(30_000),
      // Cached at the CDN via Cache-Control below instead of Next's data cache:
      // Overpass can answer 200 with a timeout remark, and that must not stick.
      cache: "no-store",
    });
  } catch {
    return Response.json({ error: "Datenquelle nicht erreichbar" }, { status: 503 });
  }
  if (!res.ok) {
    // 429 / 504 are Overpass saying "busy, try again later".
    return Response.json(
      { error: `Datenquelle antwortet mit ${res.status}` },
      { status: res.status === 429 || res.status === 504 ? 503 : 502 },
    );
  }

  const json = (await res.json()) as OverpassResponse;
  if (json.remark && /error|timed out/i.test(json.remark)) {
    return Response.json({ error: "Datenquelle überlastet" }, { status: 503 });
  }
  const data = parseOverpass(json);
  return Response.json(data, {
    headers: {
      "Cache-Control": `public, s-maxage=${ONE_DAY}, stale-while-revalidate=${ONE_DAY * 7}`,
    },
  });
}
