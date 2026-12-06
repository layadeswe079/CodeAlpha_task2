const express = require('express');
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');

function removeUploadedFile(filename) {
  if (!filename) return;
  fs.unlink(path.join(uploadDir, path.basename(filename)), () => {});
}

// Runs multer and turns its errors into friendly JSON messages
function handleUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Image is too large (max 5 MB)' });
    }
    return res.status(400).json({ message: err.message });
  });
}

// GET /api/posts?scope=all|following
router.get('/', auth, async (req, res) => {
  const scope = req.query.scope === 'following' ? 'following' : 'all';

  const where =
    scope === 'following'
      ? 'p.user_id = $1 OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = $1)'
      : 'TRUE';

  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.content, p.image_url, p.created_at,
              u.id AS user_id, u.name, u.username,
              (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id)::int AS like_count,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id)::int AS comment_count,
              EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked_by_me
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE ${where}
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts (text and/or one image)
router.post('/', auth, handleUpload, async (req, res) => {
  const content = (req.body.content || '').trim();
  const filename = req.file ? req.file.filename : null;
  const imageUrl = filename ? `/uploads/${filename}` : null;

  if (!content && !imageUrl) {
    return res.status(400).json({ message: 'Write something or add an image' });
  }
  if (content.length > 500) {
    removeUploadedFile(filename);
    return res.status(400).json({ message: 'Post is too long (max 500 characters)' });
  }

  try {
    const { rows } = await pool.query(
      `WITH new_post AS (
         INSERT INTO posts (user_id, content, image_url) VALUES ($1, $2, $3)
         RETURNING id, content, image_url, created_at, user_id
       )
       SELECT np.id, np.content, np.image_url, np.created_at,
              u.id AS user_id, u.name, u.username,
              0 AS like_count, 0 AS comment_count, false AS liked_by_me
       FROM new_post np
       JOIN users u ON u.id = np.user_id`,
      [req.user.id, content, imageUrl]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    removeUploadedFile(filename);
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/posts/:id (only your own)
router.delete('/:id', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'Invalid post id' });

  try {
    const result = await pool.query(
      'DELETE FROM posts WHERE id = $1 AND user_id = $2 RETURNING id, image_url',
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Post not found, or it is not yours' });
    }
    removeUploadedFile(result.rows[0].image_url);
    res.json({ message: 'Post deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/posts/:id/like
router.post('/:id/like', auth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId)) return res.status(400).json({ message: 'Invalid post id' });
  
    try {
      await pool.query(
        'INSERT INTO likes (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.user.id, postId]
      );
      const { rows } = await pool.query('SELECT COUNT(*)::int AS like_count FROM likes WHERE post_id = $1', [postId]);
      res.json({ liked: true, like_count: rows[0].like_count });
    } catch (err) {
      if (err.code === '23503') return res.status(404).json({ message: 'Post not found' });
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  });
  
  // DELETE /api/posts/:id/like (unlike)
  router.delete('/:id/like', auth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId)) return res.status(400).json({ message: 'Invalid post id' });
  
    try {
      await pool.query('DELETE FROM likes WHERE user_id = $1 AND post_id = $2', [req.user.id, postId]);
      const { rows } = await pool.query('SELECT COUNT(*)::int AS like_count FROM likes WHERE post_id = $1', [postId]);
      res.json({ liked: false, like_count: rows[0].like_count });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  });
  
  // GET /api/posts/:id/comments
  router.get('/:id/comments', auth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId)) return res.status(400).json({ message: 'Invalid post id' });
  
    try {
      const { rows } = await pool.query(
        `SELECT c.id, c.content, c.created_at, u.id AS user_id, u.name, u.username
         FROM comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.post_id = $1
         ORDER BY c.created_at ASC`,
        [postId]
      );
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  });
  
  // POST /api/posts/:id/comments
  router.post('/:id/comments', auth, async (req, res) => {
    const postId = Number(req.params.id);
    if (!Number.isInteger(postId)) return res.status(400).json({ message: 'Invalid post id' });
  
    const content = (req.body.content || '').trim();
    if (!content) return res.status(400).json({ message: 'Comment cannot be empty' });
    if (content.length > 300) return res.status(400).json({ message: 'Comment is too long (max 300 characters)' });
  
    try {
      const { rows } = await pool.query(
        `WITH new_comment AS (
           INSERT INTO comments (post_id, user_id, content) VALUES ($1, $2, $3)
           RETURNING id, content, created_at, user_id
         )
         SELECT nc.id, nc.content, nc.created_at, u.id AS user_id, u.name, u.username
         FROM new_comment nc
         JOIN users u ON u.id = nc.user_id`,
        [postId, req.user.id, content]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23503') return res.status(404).json({ message: 'Post not found' });
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  });
  
  // DELETE /api/posts/:id/comments/:commentId (only your own)
  router.delete('/:id/comments/:commentId', auth, async (req, res) => {
    const postId = Number(req.params.id);
    const commentId = Number(req.params.commentId);
    if (!Number.isInteger(postId) || !Number.isInteger(commentId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }
  
    try {
      const result = await pool.query(
        'DELETE FROM comments WHERE id = $1 AND post_id = $2 AND user_id = $3 RETURNING id',
        [commentId, postId, req.user.id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ message: 'Comment not found, or it is not yours' });
      }
      res.json({ message: 'Comment deleted' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  });

module.exports = router;