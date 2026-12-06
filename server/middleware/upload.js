const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true});

const ALLOWED = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        cb(null, crypto.randomBytes(16).toString('hex') + ALLOWED[file.mimetype]);
    },
});

module.exports = multer({
    storage,
    limits: {fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
        if (ALLOWED[file.mimetype]) cb(null, true);
        else cb(new Error('only JPG, PNG, WebP or GIF images are allowed'));
    },
});