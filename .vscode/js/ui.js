/**
 * Shared UI utilities for ECROP-zp:
 * - Toast notifications (success / error / info)
 * - Loading indicator helper
 * - Auth session validation & dynamic navigation links
 * - Safe HTML escaping
 */
(function initUI() {
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureToastContainer() {
    let container = document.getElementById('ecrop-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'ecrop-toast-container';
      container.className = 'ecrop-toast-container';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info') {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `ecrop-toast ecrop-toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('ecrop-toast-hide');
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  function showInlineMessage(containerEl, message, type = 'error') {
    if (!containerEl) return;
    if (!message) {
      containerEl.innerHTML = '';
      containerEl.style.display = 'none';
      return;
    }
    containerEl.style.display = 'block';
    containerEl.className = `ecrop-alert ecrop-alert-${type}`;
    containerEl.textContent = message;
  }

  function setButtonLoading(buttonEl, isLoading, loadingText = 'Please wait...') {
    if (!buttonEl) return;
    if (isLoading) {
      if (!buttonEl.dataset.originalText) {
        buttonEl.dataset.originalText = buttonEl.textContent;
      }
      buttonEl.disabled = true;
      buttonEl.textContent = loadingText;
    } else {
      buttonEl.disabled = false;
      if (buttonEl.dataset.originalText) {
        buttonEl.textContent = buttonEl.dataset.originalText;
      }
    }
  }

  async function requireAuth(redirectTo = 'index.html') {
    const token = window.EcropAPI.getToken();
    if (!token) {
      window.location.href = redirectTo;
      return null;
    }
    try {
      const res = await window.EcropAPI.auth.me();
      window.EcropAPI.setSession(token, res.data.user);
      return res.data.user;
    } catch {
      window.EcropAPI.clearSession();
      window.location.href = redirectTo;
      return null;
    }
  }

  async function logoutAndRedirect() {
    try {
      await window.EcropAPI.auth.logout();
    } catch {
      // Ignore network errors on logout
    }
    window.EcropAPI.clearSession();
    showToast('Logged out successfully.', 'success');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 300);
  }

  function enhanceNav(user) {
    const nav = document.querySelector('nav');
    if (!nav) return;

    // Fix broken accept-order.html link if present
    const brokenAcceptLink = nav.querySelector('a[href="accept-order.html"]');
    if (brokenAcceptLink) {
      brokenAcceptLink.setAttribute('href', 'acceptorder.html');
    }

    const existingHrefs = new Set(Array.from(nav.querySelectorAll('a')).map((a) => a.getAttribute('href')));
    const addLink = (href, text) => {
      if (existingHrefs.has(href)) return;
      const a = document.createElement('a');
      a.href = href;
      a.textContent = text;
      nav.appendChild(a);
    };

    if (user) {
      addLink('wishlist.html', 'Wishlist');
      addLink('orders.html', 'My Orders');
      addLink('profile.html', 'Profile');
      if (user.role === 'admin') {
        addLink('admin.html', 'Admin');
      }
      if (!nav.querySelector('[data-ecrop-logout]')) {
        const logoutLink = document.createElement('a');
        logoutLink.href = '#';
        logoutLink.textContent = `Logout (${user.name.split(' ')[0]})`;
        logoutLink.setAttribute('data-ecrop-logout', 'true');
        logoutLink.addEventListener('click', (e) => {
          e.preventDefault();
          logoutAndRedirect();
        });
        nav.appendChild(logoutLink);
      }
    }
  }

  window.EcropUI = {
    escapeHtml,
    showToast,
    showInlineMessage,
    setButtonLoading,
    requireAuth,
    logoutAndRedirect,
    enhanceNav
  };
})();
