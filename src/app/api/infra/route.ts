import type { NextRequest } from "next/server";
import { cellBBox } from "@/lib/infra/geo";
import { buildQuery, parseOverpass, type OverpassResponse } from "@/lib/infra/overpass";

// Infrastructure barely changes, so one Overpass call per grid cell per day is plenty.
const ONE_DAY = 60 * 60 * 24;
// Public Overpass instances, tried in order: they are volunteer-run and often busy.
const OVERPASS_URLS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
    ];

async function queryOverpass(query: string): Promise<OverpassResponse> {
  const errors: string[] = [];
  let lastError = "";
  for (const url of OVERPASS_URLS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "infra-radar-prototype/0.1 (+https://turf-map.com/radar)",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(25_000),
        // Cached at the CDN via Cache-Control below instead of Next's data cache:
        // Overpass can answer 200 with a timeout remark, and that must not stick.
        cache: "no-store",
      });
      if (!res.ok) {
        const msg = (await res.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
        lastError = `${new URL(url).host} ${res.status}: ${msg}`;
        console.error("[infra] overpass HTTP", lastError);
        errors.push(lastError);
        continue;
      }
      const text = await res.text();
      if (!text.trimStart().startsWith("{")) {
        // Overpass reports query errors as XML/HTML, whatever output format was asked for.
        const msg = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
        lastError = `${new URL(url).host}: ${msg}`;
        console.error("[infra] overpass non-JSON", lastError);
        errors.push(lastError);
        continue;
      }
      const json = JSON.parse(text) as OverpassResponse;
      if (json.remark && /error|timed out/i.test(json.remark)) {
        lastError = `${new URL(url).host}: ${json.remark.slice(0, 120)}`;
        console.error("[infra] overpass remark", lastError);
        errors.push(lastError);
        continue;
      }
      return json;
    } catch (e) {
      lastError = `${new URL(url).host}: ${e instanceof Error ? e.message : String(e)}`;
      console.error("[infra] overpass fetch failed", lastError);
      errors.push(lastError);
    }
  }
  throw new Error(errors.join(" | "));
}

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

  let json: OverpassResponse;
  try {
    json = await queryOverpass(buildQuery(cellBBox(x, y)));
  } catch (e) {
    // `detail` only names the Overpass host and its status — safe to expose, handy to debug.
    return Response.json(
      { error: "Datenquelle gerade nicht erreichbar", detail: e instanceof Error ? e.message : undefined },
      { status: 503 },
    );
  }
  const data = parseOverpass(json);
  return Response.json(data, {
    headers: {
      "Cache-Control": `public, s-maxage=${ONE_DAY}, stale-while-revalidate=${ONE_DAY * 7}`,
    },
  });
}
