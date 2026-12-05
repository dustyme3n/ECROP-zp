document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('register-form');
  const alertEl = document.getElementById('register-alert');
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.EcropUI.showInlineMessage(alertEl, '');

    const payload = {
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      location: document.getElementById('location').value.trim(),
      role: document.getElementById('role').value,
      password: document.getElementById('password').value
    };

    try {
      window.EcropUI.setButtonLoading(submitBtn, true, 'Creating account...');
      const res = await window.EcropAPI.auth.register(payload);
      window.EcropAPI.setSession(res.token, res.data.user);
      window.EcropUI.showToast('Account created successfully!', 'success');
      setTimeout(() => {
        window.location.href = 'role.html';
      }, 300);
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
      window.EcropUI.showToast(err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(submitBtn, false);
    }
  });
});
