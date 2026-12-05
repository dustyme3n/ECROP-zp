document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const requestsBody = document.getElementById('buyer-requests-tbody');
  const alertEl = document.getElementById('seller-alert');
  const addCropForm = document.getElementById('seller-add-crop-form');
  const cropCategorySelect = document.getElementById('crop-category');

  async function loadBuyerRequests() {
    requestsBody.innerHTML = '<tr><td colspan="5" class="ecrop-loading">Loading buyer requests...</td></tr>';
    try {
      const res = await window.EcropAPI.users.getBuyerRequests();
      const requests = res.data.requests || [];
      if (!requests.length) {
        requestsBody.innerHTML = '<tr><td colspan="5" class="ecrop-loading">No open buyer requests yet.</td></tr>';
        return;
      }

      const { escapeHtml } = window.EcropUI;
      requestsBody.innerHTML = requests
        .map(
          (r) => `
          <tr>
            <td>${escapeHtml(r.buyerName)}</td>
            <td>${escapeHtml(r.cropWanted)}</td>
            <td>${escapeHtml(r.quantityKg)}</td>
            <td>${escapeHtml(r.contact)}</td>
            <td>${escapeHtml(r.address)}</td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      requestsBody.innerHTML = '';
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  async function loadCategories() {
    if (!cropCategorySelect) return;
    try {
      const res = await window.EcropAPI.categories.list();
      cropCategorySelect.innerHTML = (res.data.categories || [])
        .map((c) => `<option value="${window.EcropUI.escapeHtml(c._id)}">${window.EcropUI.escapeHtml(c.name)}</option>`)
        .join('');
    } catch {
      // ignore
    }
  }

  if (addCropForm) {
    addCropForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = addCropForm.querySelector('button[type="submit"]');
      try {
        window.EcropUI.setButtonLoading(submitBtn, true, 'Publishing...');
        const formData = new FormData(addCropForm);
        await window.EcropAPI.products.create(formData);
        window.EcropUI.showToast('Crop listed for sale!', 'success');
        addCropForm.reset();
      } catch (err) {
        window.EcropUI.showToast(err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  await Promise.all([loadBuyerRequests(), loadCategories()]);
});
