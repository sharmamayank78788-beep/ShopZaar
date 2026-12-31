// POST /api/razorpay/status
// Body: { order_id }
// Used when the customer comes back from a UPI app and the page was reloaded: tells the app whether
// that Razorpay order was actually paid, so the order can still be saved.
import { json, basicAuth, keysMissing } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  if (keysMissing(env)) return json({ error: "Razorpay keys are not set on the server." }, 500);

  let b;
  try { b = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const orderId = String(b.order_id || "");
  if (!/^order_[A-Za-z0-9]+$/.test(orderId)) return json({ error: "Invalid order." }, 400);

  const res = await fetch("https://api.razorpay.com/v1/orders/" + orderId + "/payments", { headers: { Authorization: basicAuth(env) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return json({ error: "Could not check this payment." }, 502);

  const ok = (data.items || []).find((p) => p.status === "captured" || p.status === "authorized");
  return json(ok ? { paid: true, payment_id: ok.id, method: ok.method || "", amount: ok.amount } : { paid: false });
}
