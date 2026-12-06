function initPeople() {
    const me = getUser();
    const list = document.getElementById('people-list');
    const message = document.getElementById('message');
    const search = document.getElementById('search');
  
    async function load() {
      message.className = 'muted';
      message.textContent = 'Loading...';
      try {
        const users = await api(`/users?q=${encodeURIComponent(search.value.trim())}`);
        message.textContent = users.length ? '' : 'No people found.';
        list.innerHTML = users.map((u) => userRowHtml(u, me)).join('');
      } catch (err) {
        message.className = 'error';
        message.textContent = err.message;
      }
    }
  
    initFollowButtons(list);
  
    let timer;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    });
  
    load();
  }
  
  if (!isLoggedIn()) {
    window.location.replace('login.html');
  } else {
    initPeople();
  }