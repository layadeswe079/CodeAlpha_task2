function isLoggedIn() {
  return !!localStorage.getItem('token');
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
}

function setSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = 'login.html';
}

function updateAuthNav() {
  const link = document.getElementById('auth-link');
  if (!link || !isLoggedIn()) return;

  const user = getUser();
  link.textContent = 'Logout';
  link.href = '#';
  link.addEventListener('click', (e) => {
    e.preventDefault();
    logout();
  });

  if (user && !document.getElementById('profile-link')) {
    const profileLink = document.createElement('a');
    profileLink.id = 'profile-link';
    profileLink.href = `profile.html?u=${encodeURIComponent(user.username)}`;
    profileLink.textContent = 'My Profile';
    link.parentNode.insertBefore(profileLink, link);
  }
}

document.addEventListener('DOMContentLoaded', updateAuthNav);