const welcome = document.getElementById('welcome');
const user = getUser();

welcome.textContent = user
  ? `Welcome, ${user.name}! Your feed arrives in the next step.`
  : 'Log in or register to get started.';