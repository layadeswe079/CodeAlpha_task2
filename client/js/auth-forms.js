function setupAuthForm(formId, endpoint, getBody) {
    const form = document.getElementById(formId);
    if (!form) return;
  
    const msg = document.getElementById('form-message');
    const button = form.querySelector('button[type="submit"]');
  
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.textContent = '';
      button.disabled = true;
  
      try {
        const data = await api(endpoint, { method: 'POST', body: JSON.stringify(getBody()) });
        setSession(data.token, data.user);
        window.location.href = 'index.html';
      } catch (err) {
        msg.textContent = err.message;
        button.disabled = false;
      }
    });
  }
  
  setupAuthForm('login-form', '/auth/login', () => ({
    email: document.getElementById('email').value,
    password: document.getElementById('password').value,
  }));
  
  setupAuthForm('register-form', '/auth/register', () => {
    const password = document.getElementById('password').value;
    if (password !== document.getElementById('confirm-password').value) {
      throw new Error('Passwords do not match');
    }
    return {
      name: document.getElementById('name').value,
      username: document.getElementById('username').value,
      email: document.getElementById('email').value,
      password,
    };
  });