const { v2: cloudinary } = require('cloudinary');
const config = require('../config/env');

const MIME_TYPES = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function getConfiguredClient() {
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return cloudinary;
}

function toImageDataUri(base64Input, imageExt) {
  if (typeof base64Input !== 'string' || !base64Input.trim()) {
    const error = new Error('An image file or Base64 image is required.');
    error.status = 400;
    throw error;
  }

  const input = base64Input.trim();
  const dataUriMatch = input.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (dataUriMatch) {
    const mimeType = dataUriMatch[1].toLowerCase();
    if (!Object.values(MIME_TYPES).includes(mimeType)) {
      const error = new Error('Unsupported image type.');
      error.status = 400;
      throw error;
    }
    return input;
  }

  const extension = String(imageExt || 'png').toLowerCase().replace(/^\./, '');
  const mimeType = MIME_TYPES[extension];
  if (!mimeType) {
    const error = new Error('Unsupported image extension.');
    error.status = 400;
    throw error;
  }

  return `data:${mimeType};base64,${input.replace(/ /g, '+')}`;
}

function getSecureUrl(result) {
  if (!result || typeof result.secure_url !== 'string' || !result.secure_url.startsWith('https://')) {
    throw new Error('Cloudinary did not return a secure image URL.');
  }
  return result.secure_url;
}

async function uploadImage({ file, base64, imageExt, folder = 'ijobhunt' }) {
  const client = getConfiguredClient();
  const options = { folder, resource_type: 'image' };
  let result;

  if (file) {
    if (!Buffer.isBuffer(file.buffer) || !Object.values(MIME_TYPES).includes(file.mimetype)) {
      const error = new Error('Unsupported image upload.');
      error.status = 400;
      throw error;
    }

    result = await new Promise((resolve, reject) => {
      const stream = client.uploader.upload_stream(options, (error, response) => {
        if (error) return reject(error);
        resolve(response);
      });
      stream.end(file.buffer);
    });
  } else {
    result = await client.uploader.upload(toImageDataUri(base64, imageExt), options);
  }

  return getSecureUrl(result);
}

module.exports = { uploadImage };
