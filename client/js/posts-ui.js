function postHtml(p, me) {
    const canDelete = p.user_id === me.id;
    return `
      <article class="post" data-id="${p.id}">
        <div class="post-head">
          <a href="profile.html?u=${encodeURIComponent(p.username)}" class="post-author">
            <span class="avatar">${escapeHtml(p.name.charAt(0).toUpperCase())}</span>
            <span><strong>${escapeHtml(p.name)}</strong> <span class="muted">@${escapeHtml(p.username)}</span></span>
          </a>
          <span class="muted">${timeAgo(p.created_at)}</span>
        </div>
        ${p.content ? `<p class="post-body">${escapeHtml(p.content)}</p>` : ''}
        ${p.image_url ? `<img class="post-image" src="${escapeHtml(SERVER_URL + p.image_url)}" alt="Post image">` : ''}
  
        <div class="post-actions">
          <button class="action-btn ${p.liked_by_me ? 'liked' : ''}" data-action="like">
            <span class="heart">${p.liked_by_me ? '♥' : '♡'}</span> <span class="like-count">${p.like_count}</span>
          </button>
          <button class="action-btn" data-action="toggle-comments">
            💬 <span class="comment-count">${p.comment_count}</span>
          </button>
          ${canDelete ? '<button class="link-btn" data-action="delete">Delete</button>' : ''}
        </div>
  
        <div class="comments" style="display:none">
          <div class="comment-list"></div>
          <div class="comment-form">
            <input type="text" class="comment-input" maxlength="300" placeholder="Write a comment...">
            <button class="btn btn-sm" data-action="send-comment">Send</button>
          </div>
          <p class="error comment-error"></p>
        </div>
      </article>`;
  }
  
  function commentHtml(c, me) {
    return `
      <div class="comment" data-comment-id="${c.id}">
        <strong>${escapeHtml(c.name)}</strong>
        <span class="muted">@${escapeHtml(c.username)} · ${timeAgo(c.created_at)}</span>
        <p>${escapeHtml(c.content)}</p>
        ${c.user_id === me.id ? '<button class="link-btn" data-action="delete-comment">Delete</button>' : ''}
      </div>`;
  }
  
  // Wires up likes, comments and delete for every post card inside `container`
  function initPostInteractions(container, me, { onEmpty, onDeleted } = {}) {
    function changeCommentCount(article, delta) {
      const el = article.querySelector('.comment-count');
      el.textContent = Math.max(0, Number(el.textContent) + delta);
    }
  
    async function toggleLike(btn, postId) {
      const liked = btn.classList.contains('liked');
      btn.disabled = true;
      try {
        const data = await api(`/posts/${postId}/like`, { method: liked ? 'DELETE' : 'POST' });
        btn.classList.toggle('liked', data.liked);
        btn.querySelector('.heart').textContent = data.liked ? '♥' : '♡';
        btn.querySelector('.like-count').textContent = data.like_count;
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
      }
    }
  
    async function toggleComments(article, postId) {
      const panel = article.querySelector('.comments');
      const opening = panel.style.display === 'none';
      panel.style.display = opening ? 'block' : 'none';
      if (!opening || panel.dataset.loaded) return;
  
      try {
        const comments = await api(`/posts/${postId}/comments`);
        panel.querySelector('.comment-list').innerHTML = comments.map((c) => commentHtml(c, me)).join('');
        panel.dataset.loaded = 'true';
      } catch (err) {
        panel.querySelector('.comment-error').textContent = err.message;
      }
    }
  
    async function sendComment(article, postId) {
      const panel = article.querySelector('.comments');
      const input = panel.querySelector('.comment-input');
      const errorEl = panel.querySelector('.comment-error');
      const content = input.value.trim();
      errorEl.textContent = '';
      if (!content) return;
  
      input.disabled = true;
      try {
        const comment = await api(`/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ content }),
        });
        panel.querySelector('.comment-list').insertAdjacentHTML('beforeend', commentHtml(comment, me));
        input.value = '';
        changeCommentCount(article, 1);
      } catch (err) {
        errorEl.textContent = err.message;
      } finally {
        input.disabled = false;
        input.focus();
      }
    }
  
    async function deleteComment(article, btn, postId) {
      if (!confirm('Delete this comment?')) return;
      const commentEl = btn.closest('.comment');
      try {
        await api(`/posts/${postId}/comments/${commentEl.dataset.commentId}`, { method: 'DELETE' });
        commentEl.remove();
        changeCommentCount(article, -1);
      } catch (err) {
        alert(err.message);
      }
    }
  
    async function deletePost(article, postId) {
      if (!confirm('Delete this post?')) return;
      try {
        await api(`/posts/${postId}`, { method: 'DELETE' });
        article.remove();
        if (onDeleted) onDeleted();
        if (!container.children.length && onEmpty) onEmpty();
      } catch (err) {
        alert(err.message);
      }
    }
  
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
  
      const article = btn.closest('.post');
      const postId = article.dataset.id;
  
      switch (btn.dataset.action) {
        case 'like': return toggleLike(btn, postId);
        case 'toggle-comments': return toggleComments(article, postId);
        case 'send-comment': return sendComment(article, postId);
        case 'delete-comment': return deleteComment(article, btn, postId);
        case 'delete': return deletePost(article, postId);
      }
    });
  
    container.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('comment-input')) {
        e.preventDefault();
        const article = e.target.closest('.post');
        sendComment(article, article.dataset.id);
      }
    });
  }