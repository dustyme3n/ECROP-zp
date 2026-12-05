document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const form = document.getElementById('cart-form');
  const tbody = document.getElementById('cart-tbody');
  const alertEl = document.getElementById('cart-alert');
  const subtotalEl = document.getElementById('cart-subtotal');
  const deliveryEl = document.getElementById('cart-delivery');
  const totalEl = document.getElementById('cart-total');
  const clearBtn = document.getElementById('clear-cart-btn');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  let products = [];

  function updateSummaryPreview() {
    let subtotal = 0;
    const inputs = tbody.querySelectorAll('input[data-product-id]');
    inputs.forEach((input) => {
      const price = Number(input.dataset.price || 0);
      const qty = Math.max(0, Math.floor(Number(input.value || 0)));
      subtotal += price * qty;
    });
    const deliveryFee = subtotal > 0 && subtotal < 1000 ? 50 : 0;
    const total = subtotal + deliveryFee;

    subtotalEl.textContent = `Rs ${subtotal.toFixed(2)}`;
    deliveryEl.textContent = deliveryFee === 0 && subtotal > 0 ? 'Free (Orders Rs 1000+)' : `Rs ${deliveryFee.toFixed(2)}`;
    totalEl.textContent = `Rs ${total.toFixed(2)}`;
  }

  async function loadCartAndProducts() {
    tbody.innerHTML = '<tr><td colspan="4" class="ecrop-loading">Loading your cart...</td></tr>';
    try {
      const [productsRes, cartRes] = await Promise.all([
        window.EcropAPI.products.list({ limit: 100, sort: 'name_asc' }),
        window.EcropAPI.cart.get()
      ]);

      products = productsRes.data.products || [];
      const cart = cartRes.data.cart || { items: [] };
      const qtyByProductId = new Map(
        (cart.items || []).map((item) => [String(item.product?._id || item.product), item.quantity])
      );

      if (!products.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="ecrop-loading">No crops available right now.</td></tr>';
        return;
      }

      const { escapeHtml } = window.EcropUI;
      tbody.innerHTML = products
        .map((p) => {
          const currentQty = qtyByProductId.get(String(p._id)) || 0;
          return `
            <tr>
              <td>
                <strong>${escapeHtml(p.name)}</strong>
                <div class="small">Available: ${escapeHtml(p.stockKg)} kg (${escapeHtml(p.location)})</div>
              </td>
              <td>${escapeHtml(p.price)}</td>
              <td>
                <input
                  type="number"
                  min="0"
                  max="${escapeHtml(p.stockKg)}"
                  value="${currentQty}"
                  data-product-id="${escapeHtml(p._id)}"
                  data-price="${escapeHtml(p.price)}"
                >
              </td>
              <td>
                ${
                  currentQty > 0
                    ? `<button type="button" class="btn btn-sm btn-danger" data-remove="${escapeHtml(p._id)}">Remove</button>`
                    : '<span class="small">-</span>'
                }
              </td>
            </tr>
          `;
        })
        .join('');

      updateSummaryPreview();
    } catch (err) {
      tbody.innerHTML = '';
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  tbody.addEventListener('input', (e) => {
    if (e.target.matches('input[data-product-id]')) {
      updateSummaryPreview();
    }
  });

  tbody.addEventListener('click', async (e) => {
    const removeBtn = e.target.closest('[data-remove]');
    if (!removeBtn) return;

    const productId = removeBtn.getAttribute('data-remove');
    try {
      await window.EcropAPI.cart.removeItem(productId);
      window.EcropUI.showToast('Item removed from cart.', 'info');
      await loadCartAndProducts();
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', async () => {
      try {
        await window.EcropAPI.cart.clear();
        window.EcropUI.showToast('Cart cleared.', 'info');
        await loadCartAndProducts();
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      }
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.EcropUI.showInlineMessage(alertEl, '');

      const items = Array.from(tbody.querySelectorAll('input[data-product-id]'))
        .map((input) => ({
          productId: input.dataset.productId,
          quantity: Math.floor(Number(input.value || 0))
        }))
        .filter((item) => item.quantity > 0);

      if (!items.length) {
        const msg = 'Please select at least 1 kg of any vegetable before proceeding to payment.';
        window.EcropUI.showInlineMessage(alertEl, msg, 'error');
        window.EcropUI.showToast(msg, 'error');
        return;
      }

      try {
        window.EcropUI.setButtonLoading(submitBtn, true, 'Saving cart...');
        await window.EcropAPI.cart.bulkSync(items);
        window.EcropUI.showToast('Cart saved! Proceeding to payment.', 'success');
        window.location.href = 'payment.html';
      } catch (err) {
        window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
        window.EcropUI.showToast(err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  await loadCartAndProducts();
});
