const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, and WebP images are allowed.', 400));
    }
    return cb(null, true);
  }
});

/**
 * Uploads an image buffer to Cloudinary when configured, or stores it safely under /uploads locally.
 */
async function uploadProductImage(file) {
  if (!file) return null;

  if (isCloudinaryConfigured()) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'ecrop-zp/products',
          resource_type: 'image',
          transformation: [{ width: 900, height: 900, crop: 'limit', quality: 'auto' }]
        },
        (error, uploaded) => {
          if (error) return reject(error);
          return resolve(uploaded);
        }
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id
    };
  }

  const uploadsDir = path.join(__dirname, '..', 'uploads');
  await fs.promises.mkdir(uploadsDir, { recursive: true });
  const ext = file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.join(uploadsDir, safeName);
  await fs.promises.writeFile(targetPath, file.buffer);

  return {
    url: `/uploads/${safeName}`,
    publicId: `local:${safeName}`
  };
}

async function deleteProductImage(publicId) {
  if (!publicId) return;

  if (publicId.startsWith('local:')) {
    const fileName = path.basename(publicId.slice('local:'.length));
    const localPath = path.join(__dirname, '..', 'uploads', fileName);
    await fs.promises.unlink(localPath).catch(() => {});
    return;
  }

  if (isCloudinaryConfigured()) {
    await cloudinary.uploader.destroy(publicId).catch(() => {});
  }
}

module.exports = {
  upload,
  uploadProductImage,
  deleteProductImage
};
