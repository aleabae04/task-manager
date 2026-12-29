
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

// GET /api/courses
// Mengambil semua mata kuliah milik user
export async function getCourses(req, res, next) {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT *
       FROM courses
       WHERE user_id = $1
       ORDER BY course_name ASC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      message: 'Daftar mata kuliah berhasil diambil.',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/courses/:id
// Mengambil detail mata kuliah
export async function getCourseById(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID mata kuliah tidak valid.',
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM courses
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Mata kuliah tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail mata kuliah berhasil diambil.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/courses
// Menambahkan mata kuliah baru
export async function createCourse(req, res, next) {
  try {
    const userId = req.user.id;

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const {
      course_name,
      lecturer,
      course_code,
      description,
    } = req.body;

    if (
      typeof course_name !== 'string' ||
      !course_name.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Nama mata kuliah wajib diisi.',
      });
    }

    if (course_name.trim().length > 255) {
      return res.status(400).json({
        success: false,
        message: 'Nama mata kuliah maksimal 255 karakter.',
      });
    }

    for (const [field, value] of Object.entries({
      lecturer,
      course_code,
      description,
    })) {
      if (value != null && typeof value !== 'string') {
        return res.status(400).json({
          success: false,
          message: `${field} harus berupa teks.`,
        });
      }
    }

    const result = await pool.query(
      `INSERT INTO courses
        (user_id, course_name, lecturer, course_code, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        userId,
        course_name.trim(),
        lecturer?.trim() || null,
        course_code?.trim() || null,
        description?.trim() || null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Mata kuliah berhasil ditambahkan.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/courses/:id
// Memperbarui mata kuliah
export async function updateCourse(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID mata kuliah tidak valid.',
      });
    }

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const allowedFields = [
      'course_name',
      'lecturer',
      'course_code',
      'description',
    ];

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
       FROM courses
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (!exists.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Mata kuliah tidak ditemukan.',
      });
    }

    for (const field of updates) {
      const value = req.body[field];

      if (
        field === 'course_name' &&
        (
          typeof value !== 'string' ||
          !value.trim() ||
          value.trim().length > 255
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Nama mata kuliah tidak valid.',
        });
      }

      if (
        field !== 'course_name' &&
        value != null &&
        typeof value !== 'string'
      ) {
        return res.status(400).json({
          success: false,
          message: `${field} harus berupa teks.`,
        });
      }
    }

    const values = updates.map((field) => {
      const value = req.body[field];

      if (value == null) return null;

      return field === 'course_name'
        ? value.trim()
        : value.trim() || null;
    });

    const setClauses = updates.map(
      (field, index) => `${field} = $${index + 1}`
    );

    values.push(id, userId);

    const result = await pool.query(
      `UPDATE courses
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1}
         AND user_id = $${values.length}
       RETURNING *`,
      values
    );

    return res.status(200).json({
      success: true,
      message: 'Mata kuliah berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/courses/:id
// Menghapus mata kuliah
export async function deleteCourse(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID mata kuliah tidak valid.',
      });
    }

    const result = await pool.query(
      `DELETE FROM courses
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Mata kuliah tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Mata kuliah berhasil dihapus.',
    });
  } catch (err) {
    next(err);
  }
}
