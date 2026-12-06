function initFeed() {
    const me = getUser();
    const feed = document.getElementById('feed');
    const message = document.getElementById('message');
    const tabs = document.querySelectorAll('.tab');
    let scope = 'following';
  
    const emptyText = () =>
      scope === 'following'
        ? 'Nothing here yet. Follow people from the People page to fill your feed.'
        : 'No posts yet.';
  
    async function loadFeed() {
      message.className = 'muted';
      message.textContent = 'Loading...';
      feed.innerHTML = '';
  
      try {
        const posts = await api(`/posts?scope=${scope}`);
        if (posts.length === 0) {
          message.textContent = emptyText();
          return;
        }
        message.textContent = '';
        feed.innerHTML = posts.map((p) => postHtml(p, me)).join('');
      } catch (err) {
        message.className = 'error';
        message.textContent = err.message;
      }
    }
  
    initPostInteractions(feed, me, { onEmpty: () => (message.textContent = emptyText()) });
  
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        scope = tab.dataset.scope;
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        loadFeed();
      });
    });
  
    loadFeed();
  }
  
  if (!isLoggedIn()) {
    window.location.replace('login.html');
  } else {
    initFeed();
  }