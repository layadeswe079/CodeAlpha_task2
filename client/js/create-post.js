function initCreatePost() {
    const me = getUser();
    const textarea = document.getElementById('post-content');
    const postBtn = document.getElementById('post-btn');
    const counter = document.getElementById('char-count');
    const postError = document.getElementById('post-error');
    const imageInput = document.getElementById('post-image');
    const preview = document.getElementById('image-preview');
    const previewImg = document.getElementById('preview-img');
  
    const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    let selectedFile = null;
  
    function clearImage() {
      if (previewImg.src) URL.revokeObjectURL(previewImg.src);
      selectedFile = null;
      imageInput.value = '';
      previewImg.removeAttribute('src');
      preview.style.display = 'none';
    }
  
    textarea.addEventListener('input', () => {
      counter.textContent = 500 - textarea.value.length;
    });
  
    imageInput.addEventListener('change', () => {
      const file = imageInput.files[0];
      postError.textContent = '';
      if (!file) return;
  
      if (!file.type.startsWith('image/')) {
        postError.textContent = 'Please choose an image file.';
        clearImage();
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        postError.textContent = 'Image is too large (max 5 MB).';
        clearImage();
        return;
      }
  
      if (previewImg.src) URL.revokeObjectURL(previewImg.src);
      selectedFile = file;
      previewImg.src = URL.createObjectURL(file);
      preview.style.display = 'block';
    });
  
    document.getElementById('remove-image').addEventListener('click', clearImage);
    document.getElementById('cancel-btn').addEventListener('click', () => history.back());
  
    postBtn.addEventListener('click', async () => {
      const content = textarea.value.trim();
      postError.textContent = '';
  
      if (!content && !selectedFile) {
        postError.textContent = 'Write something or add an image.';
        return;
      }
  
      const formData = new FormData();
      formData.append('content', content);
      if (selectedFile) formData.append('image', selectedFile);
  
      postBtn.disabled = true;
      try {
        await api('/posts', { method: 'POST', body: formData });
        window.location.href = `profile.html?u=${encodeURIComponent(me.username)}`;
      } catch (err) {
        postError.textContent = err.message;
        postBtn.disabled = false;
      }
    });
  }
  
  if (!isLoggedIn()) {
    window.location.replace('login.html');
  } else {
    initCreatePost();
  }