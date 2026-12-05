document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const form = document.getElementById('payment-form');
  const alertEl = document.getElementById('payment-alert');
  const summaryEl = document.getElementById('order-summary-box');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;
  const gatewayNoticeEl = document.getElementById('gateway-notice');

  const nameInput = document.getElementById('name');
  const addressInput = document.getElementById('address');
  const phoneInput = document.getElementById('phone');

  if (nameInput && !nameInput.value) nameInput.value = user.name || '';
  if (addressInput && !addressInput.value) addressInput.value = user.address || user.location || '';
  if (phoneInput && !phoneInput.value) phoneInput.value = user.phone || '';

  let paymentConfig = { codEnabled: true, khaltiEnabled: false, stripeEnabled: false };

  // Handle Khalti redirect verification callback if returning from Khalti
  const params = new URLSearchParams(window.location.search);
  const pidx = params.get('pidx');
  const returnOrderId = params.get('orderId');
  if (pidx && returnOrderId) {
    try {
      window.EcropUI.showInlineMessage(alertEl, 'Verifying Khalti payment...', 'info');
      await window.EcropAPI.payments.verifyKhalti(pidx, returnOrderId);
      window.EcropUI.showToast('Payment verified! Order confirmed.', 'success');
      window.location.href = 'orders.html';
      return;
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  async function loadCheckoutContext() {
    try {
      const [cartRes, configRes] = await Promise.all([
        window.EcropAPI.cart.get(),
        window.EcropAPI.payments.config()
      ]);

      paymentConfig = configRes.data || paymentConfig;
      const cart = cartRes.data.cart;

      if (!cart || !cart.items.length) {
        summaryEl.innerHTML =
          '<p class="small">Your cart is empty. <a href="cart.html">Add crops to cart</a> first.</p>';
        if (submitBtn) submitBtn.disabled = true;
      } else {
        const { escapeHtml } = window.EcropUI;
        const rows = cart.items
          .map(
            (i) =>
              `<li>${escapeHtml(i.product.name)} — ${escapeHtml(i.quantity)} kg × Rs ${escapeHtml(i.priceSnapshot)} = Rs ${(i.quantity * i.priceSnapshot).toFixed(2)}</li>`
          )
          .join('');
        summaryEl.innerHTML = `
          <ul>${rows}</ul>
          <p class="small">Subtotal: Rs ${cart.subtotal.toFixed(2)} | Delivery: Rs ${cart.deliveryFee.toFixed(2)} | <strong>Total: Rs ${cart.total.toFixed(2)}</strong></p>
        `;
      }

      if (gatewayNoticeEl) {
        const notes = [];
        if (!paymentConfig.khaltiEnabled) notes.push('Khalti sandbox requires KHALTI_SECRET_KEY in backend .env');
        if (!paymentConfig.stripeEnabled) notes.push('Stripe card requires STRIPE_SECRET_KEY in backend .env');
        gatewayNoticeEl.textContent = notes.length
          ? `Gateway note: ${notes.join(' | ')}. Cash on Delivery is always ready.`
          : 'All payment gateways (COD, Khalti, Card) are configured.';
      }
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.EcropUI.showInlineMessage(alertEl, '');

      const fullName = nameInput.value.trim();
      const address = addressInput.value.trim();
      const phone = phoneInput ? phoneInput.value.trim() : user.phone || '';
      const selectedPay = form.querySelector('input[name="pay"]:checked')?.value || 'cod';

      if (selectedPay === 'khalti' && !paymentConfig.khaltiEnabled) {
        const msg = 'Khalti gateway is not configured in backend/.env yet. Please choose Cash on Delivery or configure KHALTI_SECRET_KEY.';
        window.EcropUI.showInlineMessage(alertEl, msg, 'error');
        window.EcropUI.showToast(msg, 'error');
        return;
      }

      if (selectedPay === 'card' && !paymentConfig.stripeEnabled) {
        const msg = 'Card payment (Stripe) is not configured in backend/.env yet. Please choose Cash on Delivery or configure STRIPE_SECRET_KEY.';
        window.EcropUI.showInlineMessage(alertEl, msg, 'error');
        window.EcropUI.showToast(msg, 'error');
        return;
      }

      try {
        window.EcropUI.setButtonLoading(submitBtn, true, 'Processing order...');

        const orderRes = await window.EcropAPI.orders.place({
          fullName,
          address,
          phone,
          email: user.email,
          paymentMethod: selectedPay
        });

        const order = orderRes.data.order;

        if (selectedPay === 'cod') {
          await window.EcropAPI.payments.confirmCod(order._id);
          window.EcropUI.showToast(`Order ${order.orderNumber} placed (Cash on Delivery)!`, 'success');
          setTimeout(() => {
            window.location.href = 'orders.html';
          }, 500);
          return;
        }

        if (selectedPay === 'khalti') {
          const khaltiRes = await window.EcropAPI.payments.initiateKhalti(
            order._id,
            `${window.location.origin}/payment.html?orderId=${order._id}`
          );
          if (khaltiRes.data.paymentUrl) {
            window.location.href = khaltiRes.data.paymentUrl;
            return;
          }
        }

        if (selectedPay === 'card') {
          const intentRes = await window.EcropAPI.payments.createStripeIntent(order._id);
          window.EcropUI.showInlineMessage(
            alertEl,
            `Order ${order.orderNumber} created and Stripe PaymentIntent (${intentRes.data.paymentIntentId}) initialized. Complete 3DS/card confirmation with Stripe.js.`,
            'info'
          );
          window.EcropUI.showToast(`Order ${order.orderNumber} created!`, 'success');
        }
      } catch (err) {
        window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
        window.EcropUI.showToast(err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  await loadCheckoutContext();
});
