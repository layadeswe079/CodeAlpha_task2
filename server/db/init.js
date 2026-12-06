const fs = require('fs');
const path = require('path');
const pool = require('../config/db');


(async () => {
    try {
        const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await pool.query(sql);
        console.log('Ran schema.sql');
    } catch (err) {
        console.error('DB init failed:', err.message);
    } finally {
        await pool.end();
    }
})();