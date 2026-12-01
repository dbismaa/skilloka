// Unggah gambar (JPEG/PNG/WEBP, maks 5 MB) dengan nama file acak.
// Tipe file diperiksa dua kali: dari MIME kiriman browser dan dari "magic bytes" isi file,
// lalu file disalin ke basis data agar tetap ada walau folder hosting dikosongkan.
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { persistFile, removeStoredFile } from '../storage.js';
import { HttpError } from './http.js';

const IMAGE_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const MIME_BY_EXT = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

/** Tipe MIME berdasarkan ekstensi nama file unggahan (nama file dibuat server, jadi ekstensinya tepercaya). */
export const mimeOf = (fileName) => MIME_BY_EXT[String(fileName).slice(String(fileName).lastIndexOf('.')).toLowerCase()] || 'application/octet-stream';

/** Cek tanda tangan biner JPEG / PNG / WEBP. */
function hasImageSignature(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const png = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const webp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    return jpeg || png || webp;
  } catch {
    return false;
  }
}

/** Menghapus file unggahan dari folder dan dari basis data. */
export function removeFile(p) {
  removeStoredFile(p);
}

const invalid = (msg) => new HttpError(422, msg, { file: [msg] });

/**
 * Middleware unggah gambar ke folder `dir`.
 * - max = 1 : field `field`, hasil di req.file
 * - max > 1 : field `field` boleh berisi beberapa file, hasil di req.files
 */
export function imageUpload(dir, { field = 'file', max = 1 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const base = multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (req, file, cb) => cb(null, crypto.randomUUID() + IMAGE_EXT[file.mimetype]),
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: max },
    fileFilter: (req, file, cb) => {
      if (IMAGE_EXT[file.mimetype]) return cb(null, true);
      cb(invalid('Berkas harus berupa gambar JPEG, PNG, atau WEBP.'));
    },
  });
  const upload = max > 1 ? base.array(field, max) : base.single(field);

  return (req, res, next) =>
    upload(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const msg =
            err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran file terlalu besar (maks. 5 MB).'
            : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? `Maksimal ${max} berkas gambar.`
            : 'Unggahan berkas tidak valid.';
          return next(invalid(msg));
        }
        return next(err);
      }
      const files = max > 1 ? req.files || [] : req.file ? [req.file] : [];
      if (files.some((f) => !hasImageSignature(f.path))) {
        files.forEach((f) => removeFile(f.path));
        return next(invalid('Isi berkas bukan gambar yang valid.'));
      }
      Promise.all(files.map((f) => persistFile(f.path, f.mimetype))).then(
        () => next(),
        (e) => {
          files.forEach((f) => removeFile(f.path));
          next(e);
        }
      );
    });
}
