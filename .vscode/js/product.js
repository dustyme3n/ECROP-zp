document.addEventListener('DOMContentLoaded', async () => {
  const user = window.EcropAPI.getToken() ? await window.EcropUI.requireAuth('index.html').catch(() => null) : null;
  window.EcropUI.enhanceNav(user);

  const productId = new URLSearchParams(window.location.search).get('id');
  const detailEl = document.getElementById('product-detail-container');
  const reviewsEl = document.getElementById('reviews-list');
  const alertEl = document.getElementById('product-alert');
  const reviewForm = document.getElementById('review-form');

  if (!productId) {
    detailEl.innerHTML = '<p>No crop selected. <a href="buyer.html">Back to crops</a></p>';
    return;
  }

  async function loadProduct() {
    try {
      const res = await window.EcropAPI.products.getById(productId);
      const { product, reviews } = res.data;
      const { escapeHtml } = window.EcropUI;

      detailEl.className = '';
      detailEl.innerHTML = `
        <h1>${escapeHtml(product.name)}</h1>
        ${product.image?.url ? `<p><img src="${escapeHtml(product.image.url)}" alt="${escapeHtml(product.name)}" style="max-width:240px;border-radius:8px;"></p>` : ''}
        <p>${escapeHtml(product.description || 'Fresh locally grown produce.')}</p>
        <table>
          <tr><th>Category</th><td>${escapeHtml(product.category?.name || 'Vegetables')}</td></tr>
          <tr><th>Price</th><td>Rs ${escapeHtml(product.price)} / kg</td></tr>
          <tr><th>Available Stock</th><td>${escapeHtml(product.stockKg)} kg</td></tr>
          <tr><th>Seller</th><td>${escapeHtml(product.sellerName)} (${escapeHtml(product.sellerPhone)})</td></tr>
          <tr><th>Location</th><td>${escapeHtml(product.location)}</td></tr>
          <tr><th>Rating</th><td>${escapeHtml(product.ratingsAverage || 0)} / 5 (${escapeHtml(product.ratingsCount || 0)} reviews)</td></tr>
        </table>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <input type="number" id="detail-qty" min="1" max="${escapeHtml(product.stockKg)}" value="1" style="max-width:110px;margin:0;">
          <button type="button" id="detail-add-cart" class="btn" ${product.stockKg <= 0 ? 'disabled' : ''}>Add to Cart</button>
          <button type="button" id="detail-add-wish" class="btn btn-secondary">Save to Wishlist</button>
        </div>
      `;

      document.getElementById('detail-add-cart').addEventListener('click', async () => {
        if (!window.EcropAPI.getToken()) {
          window.location.href = 'index.html';
          return;
        }
        const qty = Number(document.getElementById('detail-qty').value || 1);
        try {
          const r = await window.EcropAPI.cart.addItem(product._id, qty);
          window.EcropUI.showToast(r.message, 'success');
        } catch (err) {
          window.EcropUI.showToast(err.message, 'error');
        }
      });

      document.getElementById('detail-add-wish').addEventListener('click', async () => {
        if (!window.EcropAPI.getToken()) {
          window.location.href = 'index.html';
          return;
        }
        try {
          const r = await window.EcropAPI.wishlist.add(product._id);
          window.EcropUI.showToast(r.message, 'success');
        } catch (err) {
          window.EcropUI.showToast(err.message, 'error');
        }
      });

      if (!reviews.length) {
        reviewsEl.innerHTML = '<p class="small">No reviews yet. Be the first to review this crop!</p>';
      } else {
        reviewsEl.innerHTML = reviews
          .map(
            (rev) => `
            <div class="ecrop-stat-card" style="text-align:left;margin-bottom:8px;">
              <strong>${escapeHtml(rev.user?.name || 'Buyer')}</strong> — ${escapeHtml(rev.rating)}/5
              <p class="small" style="text-align:left;margin:4px 0 0;">${escapeHtml(rev.comment)}</p>
            </div>
          `
          )
          .join('');
      }
    } catch (err) {
      detailEl.innerHTML = '';
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.EcropAPI.getToken()) {
      window.location.href = 'index.html';
      return;
    }
    try {
      await window.EcropAPI.products.addReview(productId, {
        rating: Number(document.getElementById('review-rating').value),
        comment: document.getElementById('review-comment').value.trim()
      });
      window.EcropUI.showToast('Review saved!', 'success');
      document.getElementById('review-comment').value = '';
      await loadProduct();
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  await loadProduct();
});
