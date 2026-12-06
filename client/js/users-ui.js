function userRowHtml(u, me) {
    const isMe = u.id === me.id;
    return `
      <div class="user-row" data-user-id="${u.id}">
        <a href="profile.html?u=${encodeURIComponent(u.username)}" class="user-info">
          <span class="avatar">${escapeHtml(u.name.charAt(0).toUpperCase())}</span>
          <span>
            <strong>${escapeHtml(u.name)}</strong><br>
            <span class="muted">@${escapeHtml(u.username)}</span>
            ${u.bio ? `<br><span class="muted">${escapeHtml(u.bio)}</span>` : ''}
          </span>
        </a>
        ${isMe ? '' : `<button class="btn btn-sm ${u.is_following ? 'btn-outline' : ''}" data-action="follow" data-following="${u.is_following}">${u.is_following ? 'Following' : 'Follow'}</button>`}
      </div>`;
  }
  
  function setFollowButton(btn, following) {
    btn.dataset.following = String(following);
    btn.textContent = following ? 'Following' : 'Follow';
    btn.classList.toggle('btn-outline', following);
  }
  
  // One click handler for every Follow button inside `container`
  function initFollowButtons(container, onChange) {
    container.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action="follow"]');
      if (!btn) return;
  
      const userId = btn.closest('[data-user-id]').dataset.userId;
      const following = btn.dataset.following === 'true';
  
      btn.disabled = true;
      try {
        const data = await api(`/users/${userId}/follow`, { method: following ? 'DELETE' : 'POST' });
        setFollowButton(btn, data.following);
        if (onChange) onChange(data);
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
      }
    });
  }