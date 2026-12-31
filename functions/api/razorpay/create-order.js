// POST /api/razorpay/create-order
// Body: { items: [{ id, name, price, qty, size }], delivery: { name, phone, ... } }
// Creates a Razorpay order for the cart total and returns what Checkout needs.
import { json, basicAuth, keysMissing } from "./_shared.js";
import PRICES from "./_prices.js";

const MAX_TOTAL_RUPEES = 200000; // safety cap for one order

export async function onRequestPost({ request, env }) {
  if (keysMissing(env)) return json({ error: "Razorpay keys are not set on the server." }, 500);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length || items.length > 50) return json({ error: "Your cart is empty." }, 400);

  // Prices are checked against the server's own list (_prices.js), never trusted from the app.
  let total = 0;
  for (const it of items) {
    const price = Number(it.price), qty = Math.floor(Number(it.qty));
    if (!(qty >= 1) || qty > 20) return json({ error: "Invalid item in cart." }, 400);
    const allowed = Object.hasOwn(PRICES, String(it.id)) ? PRICES[String(it.id)] : [];
    if (!allowed.includes(price)) {
      return json({ error: `The price of "${String(it.name || "an item").slice(0, 40)}" has changed. Remove it from the cart and add it again.` }, 400);
    }
    total += price * qty;
  }
  total = Math.round(total * 100) / 100;
  if (!(total > 0) || total > MAX_TOTAL_RUPEES) return json({ error: "Order amount is not allowed." }, 400);

  const amount = Math.round(total * 100); // paise
  const receipt = "TSS-" + Date.now().toString(36).toUpperCase();
  const d = body.delivery || {};
  const summary = items.map((i) => `${String(i.name || "item").slice(0, 30)}${i.size ? " [" + String(i.size).slice(0, 10) + "]" : ""} x${i.qty}`).join(", ").slice(0, 250);

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: basicAuth(env), "Content-Type": "application/json" },
    body: JSON.stringify({
      amount, currency: "INR", receipt,
      notes: { customer: String(d.name || "").slice(0, 100), phone: String(d.phone || "").slice(0, 20), items: summary },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    return json({ error: (data.error && data.error.description) || "Could not create the payment order." }, 502);
  }
  return json({ order_id: data.id, amount: data.amount, currency: data.currency, receipt, key_id: env.RAZORPAY_KEY_ID });
}
