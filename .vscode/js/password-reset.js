document.addEventListener('DOMContentLoaded', () => {
  const forgotForm = document.getElementById('forgot-form');
  const resetForm = document.getElementById('reset-form');

  if (forgotForm) {
    const alertEl = document.getElementById('forgot-alert');
    const btn = forgotForm.querySelector('button[type="submit"]');
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        window.EcropUI.setButtonLoading(btn, true, 'Sending...');
        const email = document.getElementById('email').value.trim();
        const res = await window.EcropAPI.auth.forgotPassword(email);
        let msg = res.message;
        if (res.devResetToken) {
          msg += ` (Dev mode reset link: reset-password.html?token=${res.devResetToken})`;
        }
        window.EcropUI.showInlineMessage(alertEl, msg, 'success');
      } catch (err) {
        window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(btn, false);
      }
    });
  }

  if (resetForm) {
    const alertEl = document.getElementById('reset-alert');
    const btn = resetForm.querySelector('button[type="submit"]');
    const tokenInput = document.getElementById('token');
    const urlToken = new URLSearchParams(window.location.search).get('token');
    if (urlToken) tokenInput.value = urlToken;

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        window.EcropUI.setButtonLoading(btn, true, 'Resetting...');
        const res = await window.EcropAPI.auth.resetPassword(
          tokenInput.value.trim(),
          document.getElementById('password').value
        );
        window.EcropAPI.setSession(res.token, res.data.user);
        window.EcropUI.showToast('Password reset successfully!', 'success');
        setTimeout(() => {
          window.location.href = 'role.html';
        }, 400);
      } catch (err) {
        window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
      } finally {
        window.EcropUI.setButtonLoading(btn, false);
      }
    });
  }
});
