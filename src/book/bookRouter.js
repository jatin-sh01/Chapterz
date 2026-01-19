import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import {
  createBook,
  listBook,
  updateBook,
  getSingleBook,
  deleteBook,
} from './bookController.js';
import authenticate from '../middlewares/authenticate.js';

// ESM: derive __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Multer config with validation
const allowedImage = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const allowedPdf = new Set(['application/pdf']);

const upload = multer({
  dest: path.resolve(__dirname, '../../public/data/uploads'),
  limits: { fileSize: 10 * 1024 * 1024, files: 2 }, // 10MB/file, max 2 files
  fileFilter: (req, file, cb) => {
    if (file.fieldname === 'coverImage') {
      return cb(null, allowedImage.has(file.mimetype));
    }
    if (file.fieldname === 'file') {
      return cb(null, allowedPdf.has(file.mimetype));
    }
    // Unexpected field
    return cb(null, false);
  },
});

// Wrap upload.fields to intercept Multer errors and invalid file types
const uploadFields = upload.fields([
  { name: 'coverImage', maxCount: 1 },
  { name: 'file', maxCount: 1 },
]);
const handleUpload = (req, res, next) => {
  uploadFields(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, message: 'file too large (max 10MB)' });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({ success: false, message: 'too many files' });
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({ success: false, message: `unexpected field: ${err.field}` });
      }
      return res.status(400).json({ success: false, message: err.message });
    }
    return next(err);
  });
};

const bookRouter = express.Router();

// List with pagination
bookRouter.get('/', listBook);

// Get single
bookRouter.get('/:bookId', getSingleBook);

// Create (image + pdf)
bookRouter.post('/', authenticate, handleUpload, createBook);

// Update (optional image/pdf)
bookRouter.patch('/:bookId', authenticate, handleUpload, updateBook);

// Delete
bookRouter.delete('/:bookId', authenticate, deleteBook);

export default bookRouter;
