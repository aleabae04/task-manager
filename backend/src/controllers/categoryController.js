
import pool from '../config/db.js';

// Validasi ID PostgreSQL INTEGER
function isValidId(id) {
  if (typeof id !== 'string' && typeof id !== 'number') {
    return false;
  }

  const value = String(id);

  if (!/^[1-9]\d*$/.test(value)) {
    return false;
  }

  const number = Number(value);

  return Number.isSafeInteger(number) &&
    number <= 2147483647;
}

// Validasi body request
function isValidBody(body) {
  return body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body);
}

// GET /api/categories
// Mengambil semua kategori milik user
export async function getCategories(req, res, next) {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT *
       FROM categories
       WHERE user_id = $1
       ORDER BY category_name ASC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil diambil.',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/categories/:id
// Mengambil detail kategori
export async function getCategoryById(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid.',
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM categories
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail kategori berhasil diambil.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/categories
// Membuat kategori baru
export async function createCategory(req, res, next) {
  try {
    const userId = req.user.id;

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const { category_name, color } = req.body;

    if (
      typeof category_name !== 'string' ||
      !category_name.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi.',
      });
    }

    if (category_name.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori maksimal 100 karakter.',
      });
    }

    if (color != null && typeof color !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Warna kategori harus berupa teks.',
      });
    }

    const result = await pool.query(
      `INSERT INTO categories
        (user_id, category_name, color)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [
        userId,
        category_name.trim(),
        color?.trim() || null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/categories/:id
// Memperbarui kategori
export async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid.',
      });
    }

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const allowedFields = ['category_name', 'color'];

    const updates = Object.keys(req.body).filter(
      (field) => allowedFields.includes(field)
    );

    if (!updates.length) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diperbarui.',
      });
    }

    const exists = await pool.query(
      `SELECT id
       FROM categories
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (!exists.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    for (const field of updates) {
      const value = req.body[field];

      if (
        field === 'category_name' &&
        (
          typeof value !== 'string' ||
          !value.trim() ||
          value.trim().length > 100
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Nama kategori tidak valid.',
        });
      }

      if (
        field === 'color' &&
        value != null &&
        typeof value !== 'string'
      ) {
        return res.status(400).json({
          success: false,
          message: 'Warna kategori harus berupa teks.',
        });
      }
    }

    const values = updates.map((field) => {
      const value = req.body[field];

      if (value == null) return null;

      return field === 'category_name'
        ? value.trim()
        : value.trim() || null;
    });

    const setClauses = updates.map(
      (field, index) => `${field} = $${index + 1}`
    );

    values.push(id, userId);

    const result = await pool.query(
      `UPDATE categories
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1}
         AND user_id = $${values.length}
       RETURNING *`,
      values
    );

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/categories/:id
// Menghapus kategori
export async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid.',
      });
    }

    const result = await pool.query(
      `DELETE FROM categories
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil dihapus.',
    });
  } catch (err) {
    next(err);
  }
}
