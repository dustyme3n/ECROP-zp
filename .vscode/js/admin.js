document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const alertEl = document.getElementById('admin-alert');
  if (user.role !== 'admin') {
    window.EcropUI.showInlineMessage(alertEl, 'Admin access required. Please log in with an admin account.', 'error');
    return;
  }

  const categoriesBody = document.getElementById('admin-categories-tbody');
  const productsBody = document.getElementById('admin-products-tbody');
  const ordersBody = document.getElementById('admin-orders-tbody');
  const usersBody = document.getElementById('admin-users-tbody');
  const salesBody = document.getElementById('admin-sales-tbody');
  const prodCategorySelect = document.getElementById('prod-category');

  const categoryForm = document.getElementById('admin-category-form');
  const productForm = document.getElementById('admin-product-form');
  const editProductIdInput = document.getElementById('edit-product-id');
  const cancelEditBtn = document.getElementById('prod-cancel-edit');

  let cachedProducts = [];

  async function loadStats() {
    const res = await window.EcropAPI.admin.stats();
    const { summary, dailySales } = res.data;
    document.getElementById('stat-users').textContent = summary.totalUsers;
    document.getElementById('stat-products').textContent = summary.totalProducts;
    document.getElementById('stat-orders').textContent = summary.totalOrders;
    document.getElementById('stat-pending').textContent = summary.pendingOrders;
    document.getElementById('stat-revenue').textContent = `Rs ${summary.totalRevenue}`;

    const { escapeHtml } = window.EcropUI;
    salesBody.innerHTML = dailySales.length
      ? dailySales
          .map(
            (d) => `<tr><td>${escapeHtml(d._id)}</td><td>${escapeHtml(d.orders)}</td><td>Rs ${escapeHtml(d.revenue)}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="3" class="ecrop-loading">No sales data yet.</td></tr>';
  }

  async function loadCategories() {
    const res = await window.EcropAPI.categories.list(true);
    const categories = res.data.categories || [];
    const { escapeHtml } = window.EcropUI;

    prodCategorySelect.innerHTML = categories
      .map((c) => `<option value="${escapeHtml(c._id)}">${escapeHtml(c.name)}</option>`)
      .join('');

    categoriesBody.innerHTML = categories
      .map(
        (c) => `
        <tr>
          <td>${escapeHtml(c.name)}</td>
          <td>${escapeHtml(c.slug)}</td>
          <td>${escapeHtml(c.description || '-')}</td>
          <td><button type="button" class="btn btn-sm btn-danger" data-del-cat="${escapeHtml(c._id)}">Delete</button></td>
        </tr>
      `
      )
      .join('');
  }

  async function loadProducts() {
    const res = await window.EcropAPI.products.list({ limit: 100, includeInactive: 'true' });
    cachedProducts = res.data.products || [];
    const { escapeHtml } = window.EcropUI;

    productsBody.innerHTML = cachedProducts
      .map(
        (p) => `
        <tr>
          <td>${escapeHtml(p.name)} ${p.isFeatured ? '<span class="ecrop-badge">Featured</span>' : ''}</td>
          <td>${escapeHtml(p.category?.name || '-')}</td>
          <td>Rs ${escapeHtml(p.price)}</td>
          <td>${escapeHtml(p.stockKg)} kg</td>
          <td>${escapeHtml(p.location)}</td>
          <td>
            <button type="button" class="btn btn-sm btn-secondary" data-edit-prod="${escapeHtml(p._id)}">Edit</button>
            <button type="button" class="btn btn-sm btn-danger" data-del-prod="${escapeHtml(p._id)}">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');
  }

  async function loadOrders() {
    const res = await window.EcropAPI.admin.orders();
    const orders = res.data.orders || [];
    const { escapeHtml } = window.EcropUI;
    const statuses = ['pending', 'accepted', 'processing', 'shipped', 'delivered', 'rejected', 'cancelled'];

    ordersBody.innerHTML = orders
      .map(
        (o) => `
        <tr>
          <td><strong>${escapeHtml(o.orderNumber)}</strong></td>
          <td>${escapeHtml(o.customerDetails?.fullName || o.user?.name || '-')}</td>
          <td>Rs ${escapeHtml(o.totalAmount)}</td>
          <td>${escapeHtml(o.paymentMethod.toUpperCase())} (${escapeHtml(o.paymentStatus)})</td>
          <td><span class="ecrop-badge">${escapeHtml(o.orderStatus)}</span></td>
          <td>
            <select data-order-status="${escapeHtml(o._id)}">
              ${statuses
                .map((s) => `<option value="${s}" ${o.orderStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
          </td>
        </tr>
      `
      )
      .join('');
  }

  async function loadUsers() {
    const res = await window.EcropAPI.admin.users();
    const users = res.data.users || [];
    const { escapeHtml } = window.EcropUI;

    usersBody.innerHTML = users
      .map(
        (u) => `
        <tr>
          <td>${escapeHtml(u.name)}</td>
          <td>${escapeHtml(u.email)}</td>
          <td>${escapeHtml(u.role)}</td>
          <td>${u.isActive ? 'Active' : 'Inactive'}</td>
          <td>
            <button type="button" class="btn btn-sm btn-secondary" data-toggle-user="${escapeHtml(u._id)}" data-active="${!u.isActive}">
              ${u.isActive ? 'Deactivate' : 'Activate'}
            </button>
          </td>
        </tr>
      `
      )
      .join('');
  }

  categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.EcropAPI.categories.create({
        name: document.getElementById('cat-name').value.trim(),
        description: document.getElementById('cat-desc').value.trim()
      });
      categoryForm.reset();
      window.EcropUI.showToast('Category added!', 'success');
      await Promise.all([loadCategories(), loadStats()]);
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  categoriesBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-cat]');
    if (!btn) return;
    try {
      await window.EcropAPI.categories.remove(btn.getAttribute('data-del-cat'));
      window.EcropUI.showToast('Category deleted.', 'info');
      await Promise.all([loadCategories(), loadStats()]);
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  function resetProductForm() {
    productForm.reset();
    editProductIdInput.value = '';
    cancelEditBtn.style.display = 'none';
  }

  cancelEditBtn.addEventListener('click', resetProductForm);

  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('prod-submit-btn');
    const formData = new FormData(productForm);
    formData.set('isFeatured', document.getElementById('prod-featured').checked ? 'true' : 'false');

    const editId = editProductIdInput.value;
    try {
      window.EcropUI.setButtonLoading(btn, true, 'Saving...');
      if (editId) {
        await window.EcropAPI.products.update(editId, formData);
        window.EcropUI.showToast('Product updated!', 'success');
      } else {
        await window.EcropAPI.products.create(formData);
        window.EcropUI.showToast('Product created!', 'success');
      }
      resetProductForm();
      await Promise.all([loadProducts(), loadStats()]);
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(btn, false);
    }
  });

  productsBody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-prod]');
    const delBtn = e.target.closest('[data-del-prod]');

    if (editBtn) {
      const prod = cachedProducts.find((p) => String(p._id) === editBtn.getAttribute('data-edit-prod'));
      if (!prod) return;
      editProductIdInput.value = prod._id;
      document.getElementById('prod-name').value = prod.name;
      document.getElementById('prod-category').value = prod.category?._id || '';
      document.getElementById('prod-price').value = prod.price;
      document.getElementById('prod-stock').value = prod.stockKg;
      document.getElementById('prod-seller-name').value = prod.sellerName;
      document.getElementById('prod-seller-phone').value = prod.sellerPhone;
      document.getElementById('prod-location').value = prod.location;
      document.getElementById('prod-featured').checked = Boolean(prod.isFeatured);
      cancelEditBtn.style.display = 'inline-block';
      productForm.scrollIntoView({ behavior: 'smooth' });
    }

    if (delBtn) {
      try {
        await window.EcropAPI.products.remove(delBtn.getAttribute('data-del-prod'));
        window.EcropUI.showToast('Product deleted.', 'info');
        await Promise.all([loadProducts(), loadStats()]);
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      }
    }
  });

  ordersBody.addEventListener('change', async (e) => {
    const select = e.target.closest('[data-order-status]');
    if (!select) return;
    try {
      await window.EcropAPI.orders.updateStatus(select.getAttribute('data-order-status'), {
        orderStatus: select.value
      });
      window.EcropUI.showToast('Order status updated!', 'success');
      await loadStats();
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  usersBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-user]');
    if (!btn) return;
    try {
      await window.EcropAPI.admin.updateUser(btn.getAttribute('data-toggle-user'), {
        isActive: btn.getAttribute('data-active') === 'true'
      });
      window.EcropUI.showToast('User status updated.', 'success');
      await loadUsers();
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  });

  try {
    await Promise.all([loadStats(), loadCategories(), loadProducts(), loadOrders(), loadUsers()]);
  } catch (err) {
    window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
  }
});
