document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const tbody = document.getElementById('orders-tbody');
  const alertEl = document.getElementById('orders-alert');
  const trackForm = document.getElementById('track-form');
  const trackResult = document.getElementById('track-result');

  async function loadOrders() {
    tbody.innerHTML = '<tr><td colspan="6" class="ecrop-loading">Loading your orders...</td></tr>';
    try {
      const res = await window.EcropAPI.orders.myOrders();
      const orders = res.data.orders || [];
      if (!orders.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="ecrop-loading">You have not placed any orders yet.</td></tr>';
        return;
      }

      const { escapeHtml } = window.EcropUI;
      tbody.innerHTML = orders
        .map((o) => {
          const itemsStr = o.items.map((i) => `${i.name} (${i.quantity} kg)`).join(', ');
          const canCancel = ['pending', 'accepted'].includes(o.orderStatus);
          const sellerNote = o.sellerDecision?.note ? `<div class="small">Seller: ${escapeHtml(o.sellerDecision.note)}</div>` : '';
          return `
            <tr>
              <td>
                <strong>${escapeHtml(o.orderNumber)}</strong>
                <div class="small">${new Date(o.createdAt).toLocaleDateString()}</div>
              </td>
              <td>${escapeHtml(itemsStr)}${sellerNote}</td>
              <td>Rs ${escapeHtml(o.totalAmount)}</td>
              <td>${escapeHtml(o.paymentMethod.toUpperCase())} <span class="ecrop-badge">${escapeHtml(o.paymentStatus)}</span></td>
              <td><span class="ecrop-badge">${escapeHtml(o.orderStatus)}</span></td>
              <td>
                ${
                  canCancel
                    ? `<button type="button" class="btn btn-sm btn-danger" data-cancel="${escapeHtml(o._id)}">Cancel</button>`
                    : '<span class="small">-</span>'
                }
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      tbody.innerHTML = '';
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  tbody.addEventListener('click', async (e) => {
    const cancelBtn = e.target.closest('[data-cancel]');
    if (!cancelBtn) return;

    const orderId = cancelBtn.getAttribute('data-cancel');
    try {
      window.EcropUI.setButtonLoading(cancelBtn, true, 'Cancelling...');
      const res = await window.EcropAPI.orders.cancel(orderId, 'Cancelled by customer');
      window.EcropUI.showToast(res.message, 'success');
      await loadOrders();
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(cancelBtn, false);
    }
  });

  trackForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const orderNumber = document.getElementById('track-number').value.trim();
    try {
      const res = await window.EcropAPI.orders.track(orderNumber);
      const o = res.data.order;
      const deadline = o.sellerDecision?.deadline
        ? ` | Delivery Deadline: ${new Date(o.sellerDecision.deadline).toLocaleDateString()}`
        : '';
      window.EcropUI.showInlineMessage(
        trackResult,
        `Order ${o.orderNumber}: Status = ${o.orderStatus.toUpperCase()} | Payment = ${o.paymentStatus.toUpperCase()}${deadline}`,
        'info'
      );
    } catch (err) {
      window.EcropUI.showInlineMessage(trackResult, err.message, 'error');
    }
  });

  await loadOrders();
});
