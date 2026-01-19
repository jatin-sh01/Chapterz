import path from 'node:path';
import fs from 'node:fs';
import bookModel from './bookModel.js';
import { fileURLToPath } from 'node:url';
import cloudinary from '../config/cloudinary.js';
import createHttpError from 'http-errors';
import paginate from '../utils/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const createBook = async (req, res, next) => {
  const { title, genre } = req.body;

  // Support multer.fields() and multer.single()
  const files = req.files || {};
  const cover =
    (Array.isArray(files.coverImage) && files.coverImage[0]) ||
    (req.file && req.file.fieldname === 'coverImage' ? req.file : null);
  const bookFile =
    (Array.isArray(files.file) && files.file[0]) ||
    (req.file && req.file.fieldname === 'file' ? req.file : null);

  if (!title || !genre) {
    return next(createHttpError(400, 'title and genre are required'));
  }
  if (!cover || !bookFile) {
    return next(
      createHttpError(400, 'coverImage and file uploads are required')
    );
  }

  const coverMime = cover.mimetype?.split('/').at(-1);
  const coverPath = path.resolve(
    __dirname,
    '../../public/data/uploads',
    cover.filename
  );
  const bookFilePath = path.resolve(
    __dirname,
    '../../public/data/uploads',
    bookFile.filename
  );

  try {
    const uploadResult = await cloudinary.uploader.upload(coverPath, {
      filename_override: cover.filename,
      folder: 'book-Covers',
      ...(coverMime ? { format: coverMime } : {}),
    });

    const bookFileUploadResult = await cloudinary.uploader.upload(
      bookFilePath,
      {
        resource_type: 'raw',
        filename_override: bookFile.filename,
        folder: 'book-pdf',
        format: 'pdf',
      }
    );

    const newBook = await bookModel.create({
      title,
      genre,
      author: req.userId,
      coverImage: uploadResult.secure_url,
      file: bookFileUploadResult.secure_url,
    });

    // cleanup temp files
    await Promise.all([
      fs.promises.unlink(coverPath).catch(() => {}),
      fs.promises.unlink(bookFilePath).catch(() => {}),
    ]);

    return res.status(201).json({ id: newBook._id });
  } catch (error) {
    // best-effort cleanup on error
    await Promise.all([
      fs.promises.unlink(coverPath).catch(() => {}),
      fs.promises.unlink(bookFilePath).catch(() => {}),
    ]);
    console.error(error);
    return next(createHttpError(500, 'error while uploading the file'));
  }
};
const updateBook = async (req, res, next) => {
  const { title, description, genre } = req.body;
  const { bookId } = req.params;

  let book;
  try {
    book = await bookModel.findById(bookId);
  } catch (err) {
    return next(createHttpError(400, 'invalid book id'));
  }

  if (!book) {
    return next(createHttpError(404, 'Book not found'));
  }

  if (book.author.toString() !== String(req.userId)) {
    return next(createHttpError(403, 'You can not update others book.'));
  }

  const files = req.files || {};
  const update = {};
  if (title !== undefined) update.title = title;
  if (description !== undefined) update.description = description;
  if (genre !== undefined) update.genre = genre;

  const tempPaths = [];

  try {
    // Optional cover image
    if (files.coverImage?.[0]) {
      const cover = files.coverImage[0];
      const coverMimeType = cover.mimetype?.split('/').at(-1);
      const coverPath = path.resolve(
        __dirname,
        '../../public/data/uploads',
        cover.filename
      );

      const uploadResult = await cloudinary.uploader.upload(coverPath, {
        filename_override: cover.filename,
        folder: 'book-Covers',
        ...(coverMimeType ? { format: coverMimeType } : {}),
      });

      update.coverImage = uploadResult.secure_url;
      tempPaths.push(coverPath);
    }

    // Optional book file (pdf)
    if (files.file?.[0]) {
      const bookFile = files.file[0];
      const bookFilePath = path.resolve(
        __dirname,
        '../../public/data/uploads',
        bookFile.filename
      );

      const uploadResultPdf = await cloudinary.uploader.upload(bookFilePath, {
        resource_type: 'raw',
        filename_override: bookFile.filename,
        folder: 'book-pdf',
        format: 'pdf',
      });

      update.file = uploadResultPdf.secure_url;
      tempPaths.push(bookFilePath);
    }

    const updatedBook = await bookModel.findByIdAndUpdate(bookId, update, {
      new: true,
    });

    await Promise.all(
      tempPaths.map((p) => fs.promises.unlink(p).catch(() => {}))
    );

    return res.json(updatedBook);
  } catch (err) {
    await Promise.all(
      tempPaths.map((p) => fs.promises.unlink(p).catch(() => {}))
    );
    console.error(err);
    return next(createHttpError(500, 'error while updating the book'));
  }
};
const listBook = async (req, res, next) => {
  try {
    const { page = '1', limit = '10', search } = req.query;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);

    const query = {};
    if (search) {
      const safeSearch = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.title = { $regex: safeSearch, $options: 'i' };
    }

    const result = await paginate(bookModel, query, {
      page: pageNum,
      limit: limitNum,
      sort: { createdAt: -1 },
    });

    return res.status(200).json({
      success: true,
      ...result, // { data, pagination }
    });
  } catch (err) {
    return next(err);
  }
};
const getSingleBook = async (req, res, next) => {
  const { bookId } = req.params;

  try {
    const book = await bookModel
      .findById(bookId)
      // .populate('author', 'name _id') // uncomment if author is a ref
      .lean();

    if (!book) {
      return next(createHttpError(404, 'Book not found'));
    }

    return res.status(200).json({ success: true, data: book });
  } catch (err) {
    return next(createHttpError(400, err?.message || 'invalid book id'));
  }
};

const deleteBook = async (req, res, next) => {
  const { bookId } = req.params;

  try {
    const book = await bookModel.findById(bookId);
    if (!book) {
      return next(createHttpError(404, 'book not found'));
    }
    if (book.author.toString() !== String(req.userId)) {
      return next(createHttpError(403, 'You can not delete  book.'));
    }

    const toPublicId = (url) => {
      if (!url) return null;
      try {
        const u = new URL(url);
        const parts = u.pathname.split('/').filter(Boolean);
        const filename = parts.at(-1);
        const folder = parts.at(-2);
        if (!filename || !folder) return null;
        const nameNoExt =
          filename.split('.').slice(0, -1).join('.') || filename;
        return `${folder}/${nameNoExt}`;
      } catch {
        const parts = String(url).split('/');
        const filename = parts.at(-1)?.split('?')[0];
        const folder = parts.at(-2);
        const nameNoExt = filename?.replace(/\.[^/.]+$/, '');
        return folder && nameNoExt ? `${folder}/${nameNoExt}` : null;
      }
    };

    const coverPublicId = toPublicId(book.coverImage); // e.g. book-Covers/<name>
    const pdfPublicId = toPublicId(book.file); // e.g. book-pdf/<name>

    await Promise.all([
      coverPublicId
        ? cloudinary.uploader.destroy(coverPublicId).catch(() => {})
        : Promise.resolve(),
      pdfPublicId
        ? cloudinary.uploader
            .destroy(pdfPublicId, { resource_type: 'raw' })
            .catch(() => {})
        : Promise.resolve(),
    ]);

    await bookModel.deleteOne({ _id: bookId });

    return res.status(200).json({ success: true, id: bookId });
  } catch (err) {
    return next(createHttpError(400, err?.message || 'invalid book id'));
  }
};

export { createBook, updateBook, listBook, getSingleBook, deleteBook };
