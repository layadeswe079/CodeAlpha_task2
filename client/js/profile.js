async function initProfile() {
    const me = getUser();
    const params = new URLSearchParams(window.location.search);
    const username = (params.get('u') || me.username).toLowerCase();
  
    const header = document.getElementById('profile-header');
    const feed = document.getElementById('feed');
    const message = document.getElementById('message');
    const modal = document.getElementById('modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
  
    let profile;
    try {
      profile = await api(`/users/${encodeURIComponent(username)}`);
    } catch (err) {
      header.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
      return;
    }
  
    document.title = `@${profile.username} | MeetNet`;
  
    function renderHeader() {
      header.innerHTML = `
        <div class="profile-card" data-user-id="${profile.id}">
          <div class="profile-top">
            <span class="avatar avatar-lg">${escapeHtml(profile.name.charAt(0).toUpperCase())}</span>
            <div class="profile-info">
              <div class="profile-name-row">
                <h1>@${escapeHtml(profile.username)}</h1>
                ${
                  profile.is_me
                    ? '<button class="btn btn-sm btn-outline" id="edit-profile-btn">Edit profile</button>'
                    : `<button class="btn btn-sm ${profile.is_following ? 'btn-outline' : ''}" data-action="follow" data-following="${profile.is_following}">${profile.is_following ? 'Following' : 'Follow'}</button>`
                }
              </div>
              <div class="profile-stats">
                <span><strong id="post-count">${profile.post_count}</strong> posts</span>
                <button class="stat-btn" data-list="followers"><strong id="follower-count">${profile.follower_count}</strong> followers</button>
                <button class="stat-btn" data-list="following"><strong id="following-count">${profile.following_count}</strong> following</button>
              </div>
              <p class="profile-fullname">${escapeHtml(profile.name)}</p>
              ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
            </div>
          </div>
  
          ${profile.is_me ? '<a href="create-post.html" class="btn new-post-btn">+ New Post</a>' : ''}
  
          <form id="edit-form" class="edit-form" style="display:none">
            <label for="edit-name">Name</label>
            <input type="text" id="edit-name" maxlength="100" value="${escapeHtml(profile.name)}" required>
            <label for="edit-bio">Bio</label>
            <textarea id="edit-bio" maxlength="160" rows="3">${escapeHtml(profile.bio)}</textarea>
            <div class="edit-actions">
              <button type="submit" class="btn btn-sm">Save</button>
              <button type="button" class="link-btn" id="cancel-edit">Cancel</button>
            </div>
            <p id="edit-error" class="error"></p>
          </form>
        </div>`;
    }
  
    // Re-read the counts from the server and update them on screen
    async function refreshStats() {
      try {
        const fresh = await api(`/users/${encodeURIComponent(username)}`);
        Object.assign(profile, fresh);
        document.getElementById('post-count').textContent = fresh.post_count;
        document.getElementById('follower-count').textContent = fresh.follower_count;
        document.getElementById('following-count').textContent = fresh.following_count;
      } catch (err) {
        /* the counts just stay as they were */
      }
    }
  
    async function openList(kind) {
      modalTitle.textContent = kind === 'followers' ? 'Followers' : 'Following';
      modalBody.innerHTML = '<p class="muted">Loading...</p>';
      modal.style.display = 'flex';
  
      try {
        const users = await api(`/users/${encodeURIComponent(username)}/${kind}`);
        modalBody.innerHTML = users.length
          ? users.map((u) => userRowHtml(u, me)).join('')
          : '<p class="muted">No one here yet.</p>';
      } catch (err) {
        modalBody.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
      }
    }
  
    function closeModal() {
      modal.style.display = 'none';
    }
  
    async function loadPosts() {
      const emptyText = profile.is_me ? "You haven't posted yet." : 'No posts yet.';
      message.textContent = 'Loading...';
      try {
        const posts = await api(`/users/${encodeURIComponent(username)}/posts`);
        if (posts.length === 0) {
          message.textContent = emptyText;
          return;
        }
        message.textContent = '';
        feed.innerHTML = posts.map((p) => postHtml(p, me)).join('');
      } catch (err) {
        message.className = 'error';
        message.textContent = err.message;
      }
    }
  
    renderHeader();
  
    // Header clicks: follower/following lists, edit form
    header.addEventListener('click', (e) => {
      const statBtn = e.target.closest('[data-list]');
      if (statBtn) return openList(statBtn.dataset.list);
  
      if (e.target.closest('#edit-profile-btn')) {
        document.getElementById('edit-form').style.display = 'flex';
      } else if (e.target.closest('#cancel-edit')) {
        document.getElementById('edit-form').style.display = 'none';
      }
    });
  
    header.addEventListener('submit', async (e) => {
      if (e.target.id !== 'edit-form') return;
      e.preventDefault();
  
      const errorEl = document.getElementById('edit-error');
      errorEl.textContent = '';
  
      try {
        const updated = await api('/users/me', {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('edit-name').value,
            bio: document.getElementById('edit-bio').value,
          }),
        });
        profile.name = updated.name;
        profile.bio = updated.bio;
        localStorage.setItem('user', JSON.stringify({ ...me, name: updated.name, bio: updated.bio }));
        renderHeader();
      } catch (err) {
        errorEl.textContent = err.message;
      }
    });
  
    initFollowButtons(header, refreshStats);
    initFollowButtons(modalBody, refreshStats);
  
    document.getElementById('modal-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  
    initPostInteractions(feed, me, {
      onDeleted: refreshStats,
      onEmpty: () => (message.textContent = profile.is_me ? "You haven't posted yet." : 'No posts yet.'),
    });
  
    loadPosts();
  }
  
  if (!isLoggedIn()) {
    window.location.replace('login.html');
  } else {
    initProfile();
  }