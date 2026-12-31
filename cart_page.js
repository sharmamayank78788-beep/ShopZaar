(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const money = (n) => "₹ " + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const readCart = () => { try { const v = JSON.parse(localStorage.getItem("cart") || "[]"); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  const saveCart = (items) => localStorage.setItem("cart", JSON.stringify(items));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function count() { const n = readCart().reduce((sum, i) => sum + Math.max(0, Number(i.qty) || 0), 0); if ($("cart-count")) $("cart-count").textContent = n; document.querySelectorAll(".souled-cart-count").forEach(el => el.textContent = n); if ($("cart-total-count")) $("cart-total-count").textContent = "(" + n + " items)"; }
  function render() {
    const items = readCart(); count();
    const layout = $("cart-layout"), empty = $("cart-empty");
    if (!items.length) { layout.hidden = true; empty.hidden = false; return; }
    layout.hidden = false; empty.hidden = true;
    const host = $("cart-items"); host.innerHTML = "";
    items.forEach((item, index) => {
      const qty = Math.max(1, Math.min(10, Number(item.qty) || 1));
      const image = item.image || "";
      const card = document.createElement("article"); card.className = "cart-item-card";
      card.innerHTML = `<div class="cart-item-image">${image ? `<img src="${esc(image)}" alt="${esc(item.name)}" loading="lazy">` : `<span>Product</span>`}</div>
        <div class="cart-item-info"><h3>${esc(item.name || "Product")}</h3><p>${item.size ? "Size / variant: " + esc(item.size) : ""}${item.color ? " · " + esc(item.color) : ""}</p><b>${money(item.price)}</b>
        <div class="cart-item-controls"><button type="button" data-action="minus" data-index="${index}" aria-label="Decrease quantity">−</button><span>${qty}</span><button type="button" data-action="plus" data-index="${index}" aria-label="Increase quantity">+</button><button type="button" class="remove-item" data-action="remove" data-index="${index}">Remove</button></div></div>
        <strong class="cart-line-total">${money((Number(item.price)||0)*qty)}</strong>`;
      host.appendChild(card);
    });
    const total = items.reduce((sum, i) => sum + (Number(i.price)||0) * Math.max(1, Number(i.qty)||1), 0);
    $("sum-sub").textContent = money(total); $("sum-total").textContent = money(total);
    const pay = $("pay-online");
    if (pay) {
      const checkoutItems = items.map(item => ({
        id: item.id || item.product_id || item.productId,
        qty: Math.max(1, Number(item.qty) || 1),
        size: item.size || "",
        name: item.name || "",
        price: Number(item.price) || 0,
        mrp: Number(item.mrp) || 0,
        image: item.image || ""
      }));
      pay.href = "payment.html?items=" + encodeURIComponent(JSON.stringify(checkoutItems));
    }
  }
  document.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action]"); if (!btn) return;
    const index = Number(btn.dataset.index), items = readCart(); if (!items[index]) return;
    if (btn.dataset.action === "remove") items.splice(index, 1);
    if (btn.dataset.action === "plus") items[index].qty = Math.min(10, (Number(items[index].qty)||1)+1);
    if (btn.dataset.action === "minus") items[index].qty = Math.max(1, (Number(items[index].qty)||1)-1);
    saveCart(items); render();
  });
  $("clear-cart")?.addEventListener("click", () => { saveCart([]); render(); });
  window.addEventListener("storage", (e) => { if (e.key === "cart") render(); });
  document.addEventListener("DOMContentLoaded", render); render();
})();
