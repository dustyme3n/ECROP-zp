document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;

  window.EcropUI.enhanceNav(user);

  const buyerBtn = document.getElementById('btn-buyer');
  const sellerBtn = document.getElementById('btn-seller');
  const adminContainer = document.getElementById('admin-role-slot');
  const logoutLink = document.getElementById('nav-logout');

  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.EcropUI.logoutAndRedirect();
    });
  }

  if (user.role === 'admin' && adminContainer) {
    adminContainer.innerHTML = '<a class="btn btn-secondary" href="admin.html">Admin Dashboard</a>';
  }

  async function chooseRole(targetRole, nextUrl) {
    try {
      if (user.role !== 'admin' && user.role !== targetRole) {
        const res = await window.EcropAPI.users.updateProfile({ role: targetRole });
        window.EcropAPI.setSession(window.EcropAPI.getToken(), res.data.user);
      }
      window.location.href = nextUrl;
    } catch (err) {
      window.EcropUI.showToast(err.message, 'error');
    }
  }

  if (buyerBtn) {
    buyerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chooseRole('customer', 'buyer.html');
    });
  }

  if (sellerBtn) {
    sellerBtn.addEventListener('click', (e) => {
      e.preventDefault();
      chooseRole('seller', 'seller.html');
    });
  }
});
