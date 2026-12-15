const fs = require('fs');
const path = require('path');

const STORAGE_DIR = path.resolve(__dirname, '../../public/storage');

function ensureStorageDir(dirPath = STORAGE_DIR) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Decodes a base64 image string (with or without data URI prefix) and stores it in public/storage.
 */
function saveBase64Image(base64Input, imageExt = '', { forceDot = false } = {}) {
  if (!base64Input || typeof base64Input !== 'string') {
    return null;
  }

  ensureStorageDir();

  const match = base64Input.match(/^data:image\/([^;]+);base64,/i);
  const cleanedBase64 = base64Input
    .replace(/^data:image\/[^;]+;base64,/i, '')
    .replace(/ /g, '+');

  let ext = (imageExt || (match ? match[1] : 'png')).trim();
  if (forceDot && ext && !ext.startsWith('.')) {
    ext = `.${ext}`;
  } else if (ext && !ext.startsWith('.')) {
    ext = `.${ext}`;
  }

  const timestampSec = Math.floor(Date.now() / 1000);
  const fileName = `image${timestampSec}${ext}`;
  const fullPath = path.join(STORAGE_DIR, fileName);

  fs.writeFileSync(fullPath, Buffer.from(cleanedBase64, 'base64'));
  return fileName;
}

module.exports = { STORAGE_DIR, ensureStorageDir, saveBase64Image };
