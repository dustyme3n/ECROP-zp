document.addEventListener('DOMContentLoaded', async () => {
  const user = window.EcropAPI.getToken() ? await window.EcropUI.requireAuth('index.html').catch(() => null) : null;
  window.EcropUI.enhanceNav(user);

  const tbody = document.getElementById('crops-tbody');
  const alertEl = document.getElementById('buyer-alert');
  const searchInput = document.getElementById('filter-search');
  const categorySelect = document.getElementById('filter-category');
  const sortSelect = document.getElementById('filter-sort');
  const featuredCheckbox = document.getElementById('filter-featured');
  const pageInfo = document.getElementById('page-info');
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');

  let state = {
    page: 1,
    limit: 8,
    totalPages: 1
  };
  let wishlistIds = new Set();

  async function loadCategories() {
    try {
      const res = await window.EcropAPI.categories.list();
      const categories = res.data.categories || [];
      categories.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat._id;
        opt.textContent = cat.name;
        categorySelect.appendChild(opt);
      });
    } catch {
      // Categories filter remains optional if API fails
    }
  }

  async function loadWishlistIds() {
    if (!window.EcropAPI.getToken()) return;
    try {
      const res = await window.EcropAPI.wishlist.get();
      const items = res.data.wishlist?.products || [];
      wishlistIds = new Set(items.map((p) => String(p._id || p)));
    } catch {
      wishlistIds = new Set();
    }
  }

  async function loadProducts() {
    window.EcropUI.showInlineMessage(alertEl, '');
    tbody.innerHTML = '<tr><td colspan="6" class="ecrop-loading">Loading crops from database...</td></tr>';

    try {
      const res = await window.EcropAPI.products.list({
        search: searchInput.value.trim(),
        category: categorySelect.value,
        sort: sortSelect.value,
        featured: featuredCheckbox.checked ? 'true' : '',
        page: state.page,
        limit: state.limit
      });

      const { products, pagination } = res.data;
      state.totalPages = pagination.totalPages || 1;
      pageInfo.textContent = `Page ${pagination.page} of ${state.totalPages} (${pagination.total} crops)`;
      prevBtn.disabled = pagination.page <= 1;
      nextBtn.disabled = pagination.page >= state.totalPages;

      if (!products.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="ecrop-loading">No crops matched your filters.</td></tr>';
        return;
      }

      const { escapeHtml } = window.EcropUI;
      tbody.innerHTML = products
        .map((p) => {
          const inWishlist = wishlistIds.has(String(p._id));
          const thumbHtml = p.image?.url
            ? `<img src="${escapeHtml(p.image.url)}" alt="${escapeHtml(p.name)}" class="ecrop-crop-thumb">`
            : '';
          const featuredBadge = p.isFeatured ? ' <span class="ecrop-badge">Featured</span>' : '';
          return `
            <tr>
              <td>
                ${thumbHtml}
                <a href="product.html?id=${encodeURIComponent(p._id)}"><strong>${escapeHtml(p.name)}</strong></a>
                ${featuredBadge}
                <div class="small">Stock: ${escapeHtml(p.stockKg)} kg</div>
              </td>
              <td>${escapeHtml(p.sellerName)}</td>
              <td>${escapeHtml(p.sellerPhone)}</td>
              <td>${escapeHtml(p.location)}</td>
              <td>${escapeHtml(p.price)}</td>
              <td>
                <button type="button" class="btn btn-sm" data-add-cart="${escapeHtml(p._id)}" ${p.stockKg <= 0 ? 'disabled' : ''}>
                  ${p.stockKg <= 0 ? 'Out of stock' : '+ Cart'}
                </button>
                <button type="button" class="btn btn-sm btn-secondary" data-wishlist="${escapeHtml(p._id)}">
                  ${inWishlist ? 'Saved' : 'Wishlist'}
                </button>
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
    const cartBtn = e.target.closest('[data-add-cart]');
    const wishBtn = e.target.closest('[data-wishlist]');

    if (!cartBtn && !wishBtn) return;
    if (!window.EcropAPI.getToken()) {
      window.EcropUI.showToast('Please log in first to use cart or wishlist.', 'info');
      window.location.href = 'index.html';
      return;
    }

    if (cartBtn) {
      const productId = cartBtn.getAttribute('data-add-cart');
      try {
        window.EcropUI.setButtonLoading(cartBtn, true, 'Adding...');
        const res = await window.EcropAPI.cart.addItem(productId, 1);
        window.EcropUI.showToast(res.message || 'Added to cart.', 'success');
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(cartBtn, false);
      }
    }

    if (wishBtn) {
      const productId = wishBtn.getAttribute('data-wishlist');
      const isSaved = wishlistIds.has(productId);
      try {
        if (isSaved) {
          await window.EcropAPI.wishlist.remove(productId);
          wishlistIds.delete(productId);
          wishBtn.textContent = 'Wishlist';
          window.EcropUI.showToast('Removed from wishlist.', 'info');
        } else {
          await window.EcropAPI.wishlist.add(productId);
          wishlistIds.add(productId);
          wishBtn.textContent = 'Saved';
          window.EcropUI.showToast('Added to wishlist!', 'success');
        }
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      }
    }
  });

  let searchTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.page = 1;
      loadProducts();
    }, 250);
  });

  [categorySelect, sortSelect, featuredCheckbox].forEach((el) => {
    el.addEventListener('change', () => {
      state.page = 1;
      loadProducts();
    });
  });

  prevBtn.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      loadProducts();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (state.page < state.totalPages) {
      state.page += 1;
      loadProducts();
    }
  });

  await Promise.all([loadCategories(), loadWishlistIds()]);
  await loadProducts();
});
