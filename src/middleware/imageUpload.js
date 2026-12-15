const multer = require('multer');

const ALLOWED_IMAGE_TYPES = new Set([
  'image/avif',
  'image/gif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return callback(null, true);
    }
    const error = new Error('Only AVIF, GIF, JPEG, PNG, and WEBP image files are supported.');
    error.status = 400;
    return callback(error);
  },
});

module.exports = imageUpload;
