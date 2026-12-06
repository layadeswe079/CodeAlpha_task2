const express = require('express');
const pool = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/users?q=search : people list (everyone except you)
router.get('/', auth, async (req, res) => {
  const q = (req.query.q || '').trim();
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.username, u.bio,
              EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = u.id) AS is_following
       FROM users u
       WHERE u.id <> $1 AND ($2 = '' OR u.username ILIKE $3 OR u.name ILIKE $3)
       ORDER BY u.created_at DESC
       LIMIT 50`,
      [req.user.id, q, `%${q}%`]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/users/me : edit your name and bio
router.put('/me', auth, async (req, res) => {
  const name = (req.body.name || '').trim();
  const bio = (req.body.bio || '').trim();

  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (name.length > 100) return res.status(400).json({ message: 'Name is too long' });
  if (bio.length > 160) return res.status(400).json({ message: 'Bio is too long (max 160 characters)' });

  try {
    const { rows } = await pool.query(
      'UPDATE users SET name = $1, bio = $2 WHERE id = $3 RETURNING id, name, username, email, bio',
      [name, bio, req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/:username : profile with counts
router.get('/:username', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.username, u.bio, u.created_at,
              (SELECT COUNT(*) FROM posts WHERE user_id = u.id)::int AS post_count,
              (SELECT COUNT(*) FROM follows WHERE following_id = u.id)::int AS follower_count,
              (SELECT COUNT(*) FROM follows WHERE follower_id = u.id)::int AS following_count,
              EXISTS (SELECT 1 FROM follows WHERE follower_id = $2 AND following_id = u.id) AS is_following
       FROM users u
       WHERE u.username = $1`,
      [req.params.username.toLowerCase(), req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });
    res.json({ ...rows[0], is_me: rows[0].id === req.user.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/:username/posts
router.get('/:username/posts', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.content, p.image_url, p.created_at,
              u.id AS user_id, u.name, u.username,
              (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id)::int AS like_count,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id)::int AS comment_count,
              EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked_by_me
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE u.username = $2
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [req.user.id, req.params.username.toLowerCase()]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/:username/followers
router.get('/:username/followers', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.username, u.bio,
              EXISTS (SELECT 1 FROM follows x WHERE x.follower_id = $1 AND x.following_id = u.id) AS is_following
       FROM users target
       JOIN follows f ON f.following_id = target.id
       JOIN users u ON u.id = f.follower_id
       WHERE target.username = $2
       ORDER BY f.created_at DESC`,
      [req.user.id, req.params.username.toLowerCase()]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/:username/following
router.get('/:username/following', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.username, u.bio,
              EXISTS (SELECT 1 FROM follows x WHERE x.follower_id = $1 AND x.following_id = u.id) AS is_following
       FROM users target
       JOIN follows f ON f.follower_id = target.id
       JOIN users u ON u.id = f.following_id
       WHERE target.username = $2
       ORDER BY f.created_at DESC`,
      [req.user.id, req.params.username.toLowerCase()]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/users/:id/follow
router.post('/:id/follow', auth, async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId)) return res.status(400).json({ message: 'Invalid user id' });
  if (targetId === req.user.id) return res.status(400).json({ message: "You can't follow yourself" });

  try {
    await pool.query(
      'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, targetId]
    );
    const { rows } = await pool.query(
      'SELECT COUNT(*)::int AS follower_count FROM follows WHERE following_id = $1',
      [targetId]
    );
    res.json({ following: true, follower_count: rows[0].follower_count });
  } catch (err) {
    if (err.code === '23503') return res.status(404).json({ message: 'User not found' });
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/users/:id/follow (unfollow)
router.delete('/:id/follow', auth, async (req, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId)) return res.status(400).json({ message: 'Invalid user id' });

  try {
    await pool.query('DELETE FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, targetId]);
    const { rows } = await pool.query(
      'SELECT COUNT(*)::int AS follower_count FROM follows WHERE following_id = $1',
      [targetId]
    );
    res.json({ following: false, follower_count: rows[0].follower_count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;