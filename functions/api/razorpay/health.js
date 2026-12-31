// GET /api/razorpay/health
// Open this URL in a browser to check the setup. It never shows the keys, only whether they are set and which mode they are in.
import { json, keysMissing } from "./_shared.js";

export async function onRequestGet({ env }) {
  const id = String(env.RAZORPAY_KEY_ID || "");
  return json({
    ok: !keysMissing(env),
    keys_set: !keysMissing(env),
    mode: id.startsWith("rzp_live_") ? "live" : id.startsWith("rzp_test_") ? "test" : "unknown",
    hint: keysMissing(env) ? "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Cloudflare Pages > Settings > Variables and Secrets, then redeploy." : "Razorpay keys found."
  });
}
