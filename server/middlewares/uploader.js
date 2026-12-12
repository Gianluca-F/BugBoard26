import multer from 'multer';
import fs from 'fs';
import { randomUUID } from 'crypto';

export const UPLOAD_DIR = 'uploads';

const MAX_FILE_SIZE_MB = 20;

// Accepted MIME types, each with the extension used to save the file
const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

// The folder is ignored by git, so it may be missing after a fresh clone
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // Random name, independent of the one sent by the user: no overwrites and pathImg stays unique
    cb(null, `${randomUUID()}${ALLOWED_TYPES[file.mimetype]}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_TYPES[file.mimetype]) {
    return cb({ status: 415, message: 'Unsupported file type: only JPEG, PNG, GIF and WEBP images are allowed' });
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
}).single('image');

/**
 * Parses a multipart/form-data request with an optional image in the "image" field.
 * The saved file is available in req.file, the text fields in req.body.
 * Requests that are not multipart (e.g. JSON) pass through unchanged.
 */
export function uploadImage(req, res, next) {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next({ status: 413, message: `Image too large: the maximum size is ${MAX_FILE_SIZE_MB}MB` });
      }
      return next({ status: 400, message: err.message });
    }
    next(err);
  });
}
