const pool = require('../config/db');


(async () => {
    try {
        await pool.query('ALTER TABLE posts ADD COLUMN IF NOT EXISTS image_url TEXT');
        console.log('posts.image_url column ready');
    } catch (err) {
        console.error('Failed:', err.message);
    } finally {
        await pool.end();
    }
})();