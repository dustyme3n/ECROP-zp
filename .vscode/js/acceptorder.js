document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const alertEl = document.getElementById('accept-alert');
  const orderSelect = document.getElementById('order-selector');
  const detailsTable = document.getElementById('order-details-tbody');
  const form = document.getElementById('accept-order-form');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  let orders = [];
  let selectedOrder = null;

  function renderOrderDetails(order) {
    if (!order) {
      detailsTable.innerHTML = '<tr><td colspan="2" class="ecrop-loading">No pending orders available.</td></tr>';
      if (submitBtn) submitBtn.disabled = true;
      return;
    }

    if (submitBtn) submitBtn.disabled = !['pending', 'accepted'].includes(order.orderStatus);
    const { escapeHtml } = window.EcropUI;
    const itemSummary = order.items.map((i) => `${i.name} (${i.quantity} kg)`).join(', ');
    const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);

    detailsTable.innerHTML = `
      <tr><th>Order #</th><td>${escapeHtml(order.orderNumber)} (${escapeHtml(order.orderStatus)})</td></tr>
      <tr><th>Buyer</th><td>${escapeHtml(order.customerDetails?.fullName || order.user?.name || 'Customer')}</td></tr>
      <tr><th>Contact</th><td>${escapeHtml(order.customerDetails?.phone || order.user?.phone || 'N/A')}</td></tr>
      <tr><th>Crop(s)</th><td>${escapeHtml(itemSummary)}</td></tr>
      <tr><th>Total Quantity</th><td>${escapeHtml(totalQty)} kg (Total: Rs ${escapeHtml(order.totalAmount)})</td></tr>
      <tr><th>Delivery address</th><td>${escapeHtml(order.shippingInfo?.address || '')}</td></tr>
      <tr><th>Payment</th><td>${escapeHtml(order.paymentMethod.toUpperCase())} (${escapeHtml(order.paymentStatus)})</td></tr>
    `;
  }

  async function loadSellerOrders() {
    if (!['seller', 'admin'].includes(user.role)) {
      window.EcropUI.showInlineMessage(
        alertEl,
        'Switch to Seller role on the Role page to manage customer orders.',
        'error'
      );
      return;
    }

    try {
      const res = await window.EcropAPI.orders.sellerOrders();
      orders = res.data.orders || [];

      if (!orders.length) {
        orderSelect.innerHTML = '<option value="">No orders found</option>';
        renderOrderDetails(null);
        return;
      }

      const { escapeHtml } = window.EcropUI;
      orderSelect.innerHTML = orders
        .map(
          (o) =>
            `<option value="${escapeHtml(o._id)}">${escapeHtml(o.orderNumber)} — ${escapeHtml(o.customerDetails?.fullName)} (${escapeHtml(o.orderStatus)})</option>`
        )
        .join('');

      const queryOrderId = new URLSearchParams(window.location.search).get('orderId');
      selectedOrder =
        orders.find((o) => String(o._id) === queryOrderId) ||
        orders.find((o) => o.orderStatus === 'pending') ||
        orders[0];

      orderSelect.value = selectedOrder._id;
      renderOrderDetails(selectedOrder);
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  if (orderSelect) {
    orderSelect.addEventListener('change', () => {
      selectedOrder = orders.find((o) => String(o._id) === orderSelect.value) || null;
      renderOrderDetails(selectedOrder);
    });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!selectedOrder) return;
      window.EcropUI.showInlineMessage(alertEl, '');

      const decision = form.querySelector('input[name="decision"]:checked')?.value || 'accept';
      const deadline = document.getElementById('deadline').value;
      const deliveryTime = document.getElementById('time').value;
      const note = document.getElementById('note').value.trim();

      try {
        window.EcropUI.setButtonLoading(submitBtn, true, 'Saving decision...');
        const res = await window.EcropAPI.orders.sellerDecision(selectedOrder._id, {
          decision,
          deadline,
          deliveryTime,
          note
        });
        window.EcropUI.showToast(res.message || 'Order updated!', 'success');
        await loadSellerOrders();
      } catch (err) {
        window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
        window.EcropUI.showToast(err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  await loadSellerOrders();
});
