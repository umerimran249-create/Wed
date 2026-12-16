import { admin, member, sendPending } from "@/lib/server";

export const maxDuration = 60;
const DAILY_LIMIT = 10;
const fail = (error: string, status = 400) => Response.json({ error }, { status });
const http = (u: unknown) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);

const schema = {
  type: "object",
  properties: {
    products: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" }, price: { type: "string" }, shop: { type: "string" },
          address: { type: "string" }, image: { type: "string" }, url: { type: "string" },
        },
      },
    },
  },
};
const prompt = "List up to 3 products for sale on this page. Give only values visible on the page. price includes the currency. address is the shop's physical address if shown. image and url must be absolute links. Leave a field empty if unknown.";

async function address(shop: string, city: string) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.formattedAddress" },
    body: JSON.stringify({ textQuery: `${shop} ${city} Pakistan` }),
  }).catch(() => null);
  const j = await r?.json().catch(() => null);
  return j?.places?.[0]?.formattedAddress ?? null;
}

async function firecrawl(path: string, body: unknown) {
  const r = await fetch(`https://api.firecrawl.dev/v2/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}` },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Search service error (${r.status})`);
  return r.json();
}

export async function POST(req: Request) {
  const me = await member(req);
  if (!me) return fail("Sign in first", 401);
  if (!process.env.FIRECRAWL_API_KEY) return fail("Product search is not set up yet (FIRECRAWL_API_KEY missing)", 503);
  const body = await req.json().catch(() => ({}));
  const query = String(body.query || "").trim().slice(0, 200);
  const link = http(body.url);
  if (!link && query.length < 3) return fail("Describe what you are looking for");

  const a = admin();
  const wid = me.wedding_id;
  const city: string = me.weddings.city;
  const since = new Date(Date.now() - 86400_000).toISOString();
  const { data: recent } = await a.from("searches").select("query").eq("wedding_id", wid).gte("created_at", since);
  if (!link && recent?.some((s) => s.query === query.toLowerCase())) return Response.json({ added: 0, cached: true });
  if ((recent?.length ?? 0) >= DAILY_LIMIT) return fail(`Daily limit of ${DAILY_LIMIT} searches reached`, 429);
  const { data: log } = await a.from("searches").insert({ wedding_id: wid, query: link ?? query.toLowerCase() }).select("id").single();

  const format = { type: "json", schema, prompt };
  let pages: { url: string; json?: { products?: Record<string, string>[] }; metadata?: Record<string, string> }[] = [];
  try {
    if (link) {
      const j = await firecrawl("scrape", { url: link, formats: [format] });
      pages = [{ url: link, ...j.data }];
    } else {
      const j = await firecrawl("search", { query: `${query} price buy ${city} Pakistan`, limit: 5, country: "PK", scrapeOptions: { formats: [format] } });
      pages = j.data?.web ?? [];
    }
  } catch (e) {
    if (log) await a.from("searches").delete().eq("id", log.id); // failed searches do not count
    return fail((e as Error).message, 502);
  }

  const rows: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    for (const p of (page.json?.products ?? []).slice(0, 3)) {
      const url = http(p.url) ?? http(page.url);
      if (!p.title || !url || seen.has(url + p.title)) continue;
      seen.add(url + p.title);
      const shop = p.shop || new URL(page.url).hostname.replace("www.", "");
      rows.push({
        wedding_id: wid, query: query || "Added by link", title: p.title, url, shop,
        price: p.price || null,
        address: p.address || (await address(shop, city)),
        image: http(p.image) ?? http(page.metadata?.ogImage),
      });
    }
  }
  if (rows.length) {
    const { error } = await a.from("products").insert(rows);
    if (error) return fail(error.message, 500);
    const { data: both } = await a.from("members").select("user_id").eq("wedding_id", wid);
    const ids = (both ?? []).map((m) => m.user_id);
    await a.from("notifications").insert(ids.map((user_id) => ({ user_id, title: "New mood board posts", body: `${rows.length} posts: ${query || "added by link"}` })));
    await sendPending(ids);
  }
  return Response.json({ added: rows.length });
}
