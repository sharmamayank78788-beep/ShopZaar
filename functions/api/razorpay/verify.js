// POST /api/razorpay/verify
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Checks the signature Razorpay returned to the app, then asks Razorpay for the payment itself.
import { json, basicAuth, keysMissing, hmacHex, safeEqual } from "./_shared.js";

export async function onRequestPost({ request, env }) {
  if (keysMissing(env)) return json({ error: "Razorpay keys are not set on the server." }, 500);

  let b;
  try { b = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const orderId = String(b.razorpay_order_id || ""), payId = String(b.razorpay_payment_id || ""), sig = String(b.razorpay_signature || "");
  if (!orderId || !payId || !sig) return json({ verified: false, error: "Missing payment details." }, 400);

  const expected = await hmacHex(env.RAZORPAY_KEY_SECRET, orderId + "|" + payId);
  if (!safeEqual(expected, sig)) return json({ verified: false, error: "Payment signature did not match." }, 400);

  const res = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(payId), { headers: { Authorization: basicAuth(env) } });
  const p = await res.json().catch(() => ({}));
  if (!res.ok || p.order_id !== orderId) return json({ verified: false, error: "Payment could not be confirmed." }, 400);

  const paid = p.status === "captured" || p.status === "authorized";
  return json({ verified: paid, status: p.status, method: p.method || "", amount: p.amount, order_id: p.order_id, payment_id: p.id });
}
