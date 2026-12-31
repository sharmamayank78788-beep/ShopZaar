// CORS for the Razorpay API routes.
// The Android app serves the website from https://appassets.androidplatform.net, so that origin
// (and your live site) must be allowed. Add more with the ALLOWED_ORIGINS variable
// (comma separated) in Cloudflare Pages -> Settings -> Environment variables.
const DEFAULT_ORIGINS = [
  "https://appassets.androidplatform.net",
  "https://the-soul-store.pages.dev",
];

export async function onRequest(context) {
  const { request, env } = context;
  const extra = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const allowed = DEFAULT_ORIGINS.concat(extra);
  const origin = request.headers.get("Origin") || "";
  const cors = {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  const res = await context.next();
  const out = new Response(res.body, res);
  Object.entries(cors).forEach(([k, v]) => out.headers.set(k, v));
  out.headers.set("Cache-Control", "no-store");
  return out;
}
