export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Error spesifik PostgreSQL
  if (err?.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'Data sudah terdaftar (konflik nilai unik).',
    });
  }

  if (err?.code === '22P02') {
    return res.status(400).json({
      success: false,
      message: 'Format identifier/parameter tidak valid.',
    });
  }

  const status = err?.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: status === 500 ? 'Terjadi kesalahan pada server.' : err.message,
  });
}
