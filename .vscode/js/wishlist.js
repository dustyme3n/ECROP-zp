document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const tbody = document.getElementById('wishlist-tbody');
  const alertEl = document.getElementById('wishlist-alert');

  async function loadWishlist() {
    tbody.innerHTML = '<tr><td colspan="5" class="ecrop-loading">Loading wishlist...</td></tr>';
    try {
      const res = await window.EcropAPI.wishlist.get();
      const products = res.data.wishlist?.products || [];
      if (!products.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="ecrop-loading">Your wishlist is empty. <a href="buyer.html">Browse crops</a>.</td></tr>';
        return;
      }

      const { escapeHtml } = window.EcropUI;
      tbody.innerHTML = products
        .map(
          (p) => `
          <tr>
            <td><a href="product.html?id=${encodeURIComponent(p._id)}"><strong>${escapeHtml(p.name)}</strong></a></td>
            <td>${escapeHtml(p.sellerName)}</td>
            <td>${escapeHtml(p.location)}</td>
            <td>${escapeHtml(p.price)}</td>
            <td>
              <button type="button" class="btn btn-sm" data-cart="${escapeHtml(p._id)}">+ Cart</button>
              <button type="button" class="btn btn-sm btn-danger" data-remove="${escapeHtml(p._id)}">Remove</button>
            </td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = '';
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  tbody.addEventListener('click', async (e) => {
    const cartBtn = e.target.closest('[data-cart]');
    const removeBtn = e.target.closest('[data-remove]');
    if (cartBtn) {
      try {
        const res = await window.EcropAPI.cart.addItem(cartBtn.getAttribute('data-cart'), 1);
        window.EcropUI.showToast(res.message, 'success');
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      }
    }
    if (removeBtn) {
      try {
        await window.EcropAPI.wishlist.remove(removeBtn.getAttribute('data-remove'));
        window.EcropUI.showToast('Removed from wishlist.', 'info');
        await loadWishlist();
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      }
    }
  });

  await loadWishlist();
});
