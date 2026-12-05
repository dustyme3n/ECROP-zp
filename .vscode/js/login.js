document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const messageEl = document.getElementById('auth-message');
  const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  if (window.EcropAPI.getToken()) {
    window.EcropAPI.auth
      .me()
      .then((res) => {
        window.EcropAPI.setSession(window.EcropAPI.getToken(), res.data.user);
        window.location.href = res.data.user.role === 'admin' ? 'admin.html' : 'role.html';
      })
      .catch(() => {
        window.EcropAPI.clearSession();
      });
  }

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.EcropUI.showInlineMessage(messageEl, '');

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
      window.EcropUI.setButtonLoading(submitBtn, true, 'Logging in...');
      const res = await window.EcropAPI.auth.login({ email, password });
      window.EcropAPI.setSession(res.token, res.data.user);
      window.EcropUI.showToast('Login successful!', 'success');

      setTimeout(() => {
        window.location.href = res.data.user.role === 'admin' ? 'admin.html' : 'role.html';
      }, 300);
    } catch (err) {
      window.EcropUI.showInlineMessage(messageEl, err.message, 'error');
      window.EcropUI.showToast(err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(submitBtn, false);
    }
  });
});
