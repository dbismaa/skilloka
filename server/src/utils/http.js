// Helper respons REST API dengan format yang sama seperti versi Laravel:
//   sukses : { success: true,  message?, data }
//   gagal  : { success: false, message, errors? }

export function ok(res, data = null, message, status = 200) {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  return res.status(status).json(body);
}

export function fail(res, status, message, errors) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(status).json(body);
}

/** Error yang sengaja dilempar dari handler; ditangkap error handler pusat di index.js. */
export class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/** Membungkus handler async agar error otomatis diteruskan ke next(). */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Ambil id numerik dari parameter URL; lempar 404 bila tidak valid. */
export function idParam(req, name = 'id') {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, 'Data tidak ditemukan.');
  return id;
}

/** Konversi kolom NUMERIC (string dari node-postgres) menjadi number. */
export const num = (v) => (v === null || v === undefined ? null : Number(v));
