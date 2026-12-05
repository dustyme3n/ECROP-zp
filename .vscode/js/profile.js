document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.EcropUI.requireAuth('index.html');
  if (!user) return;
  window.EcropUI.enhanceNav(user);

  const alertEl = document.getElementById('profile-alert');
  const profileForm = document.getElementById('profile-form');
  const passwordForm = document.getElementById('password-form');

  async function loadProfile() {
    try {
      const res = await window.EcropAPI.users.getProfile();
      const u = res.data.user;
      document.getElementById('prof-name').value = u.name || '';
      document.getElementById('prof-email').value = u.email || '';
      document.getElementById('prof-phone').value = u.phone || '';
      document.getElementById('prof-location').value = u.location || '';
      document.getElementById('prof-address').value = u.address || '';
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    }
  }

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = profileForm.querySelector('button[type="submit"]');
    try {
      window.EcropUI.setButtonLoading(btn, true, 'Saving...');
      const res = await window.EcropAPI.users.updateProfile({
        name: document.getElementById('prof-name').value.trim(),
        phone: document.getElementById('prof-phone').value.trim(),
        location: document.getElementById('prof-location').value.trim(),
        address: document.getElementById('prof-address').value.trim()
      });
      window.EcropAPI.setSession(window.EcropAPI.getToken(), res.data.user);
      window.EcropUI.showToast('Profile updated!', 'success');
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(btn, false);
    }
  });

  passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = passwordForm.querySelector('button[type="submit"]');
    try {
      window.EcropUI.setButtonLoading(btn, true, 'Updating...');
      const res = await window.EcropAPI.users.changePassword({
        currentPassword: document.getElementById('cur-password').value,
        newPassword: document.getElementById('new-password').value
      });
      if (res.token) {
        window.EcropAPI.setSession(res.token, res.data.user);
      }
      passwordForm.reset();
      window.EcropUI.showToast('Password updated successfully!', 'success');
    } catch (err) {
      window.EcropUI.showInlineMessage(alertEl, err.message, 'error');
    } finally {
      window.EcropUI.setButtonLoading(btn, false);
    }
  });

  await loadProfile();
});
