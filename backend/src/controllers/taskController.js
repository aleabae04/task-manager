
import pool from '../config/db.js';

const allowedPriorities = ['low', 'medium', 'high'];
const allowedStatuses = ['pending', 'in_progress', 'completed'];

// Memastikan ID merupakan bilangan bulat positif
function isValidId(id) {
  return Number.isInteger(Number(id)) && Number(id) > 0;
}

function isValidBody(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body);
}

// Memastikan mata kuliah atau kategori milik user yang sedang login
async function validateOwnership(table, id, userId) {
  if (id === null || id === undefined) return true;

  const result = await pool.query(
    `SELECT id FROM ${table} WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );

  return result.rows.length > 0;
}

// GET /api/tasks
// Menampilkan semua tugas milik user
export async function getTasks(req, res, next) {
  try {
    const userId = req.user.id;
    const { status, priority, search } = req.query;

    let query = `
      SELECT
        t.*,
        c.course_name,
        cat.category_name
      FROM tasks t
      LEFT JOIN courses c ON t.course_id = c.id
      LEFT JOIN categories cat ON t.category_id = cat.id
      WHERE t.user_id = $1
    `;

    const values = [userId];

    if (status) {
      values.push(status);
      query += ` AND t.status = $${values.length}`;
    }

    if (priority) {
      values.push(priority);
      query += ` AND t.priority = $${values.length}`;
    }

    if (search) {
      values.push(`%${search}%`);
      query += ` AND t.title ILIKE $${values.length}`;
    }

    query += ' ORDER BY t.deadline ASC NULLS LAST, t.created_at DESC';

    const result = await pool.query(query, values);

    return res.status(200).json({
      success: true,
      message: 'Daftar tugas berhasil diambil.',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/tasks/:id
// Menampilkan detail tugas
export async function getTaskById(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID tugas tidak valid.',
      });
    }

    const result = await pool.query(
      `SELECT
         t.*,
         c.course_name,
         cat.category_name
       FROM tasks t
       LEFT JOIN courses c ON t.course_id = c.id
       LEFT JOIN categories cat ON t.category_id = cat.id
       WHERE t.id = $1 AND t.user_id = $2`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Tugas tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/tasks
// Menambahkan tugas baru
export async function createTask(req, res, next) {
  try {
    const userId = req.user.id;

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const {
      course_id,
      category_id,
      title,
      description,
      deadline,
      priority = 'medium',
      status = 'pending',
    } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Judul tugas wajib diisi.',
      });
    }

    if (title.trim().length > 200) {
      return res.status(400).json({
        success: false,
        message: 'Judul tugas maksimal 200 karakter.',
      });
    }

    if (!allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: 'Prioritas harus low, medium, atau high.',
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status tugas tidak valid.',
      });
    }

    if (
      course_id != null &&
      !isValidId(course_id)
    ) {
      return res.status(400).json({
        success: false,
        message: 'ID mata kuliah tidak valid.',
      });
    }

    if (
      category_id != null &&
      !isValidId(category_id)
    ) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid.',
      });
    }

    if (deadline != null && Number.isNaN(Date.parse(deadline))) {
      return res.status(400).json({
        success: false,
        message: 'Format deadline tidak valid.',
      });
    }

    const courseValid = await validateOwnership(
      'courses',
      course_id,
      userId
    );

    if (!courseValid) {
      return res.status(400).json({
        success: false,
        message: 'Mata kuliah tidak ditemukan.',
      });
    }

    const categoryValid = await validateOwnership(
      'categories',
      category_id,
      userId
    );

    if (!categoryValid) {
      return res.status(400).json({
        success: false,
        message: 'Kategori tidak ditemukan.',
      });
    }

    const result = await pool.query(
      `INSERT INTO tasks
        (user_id, course_id, category_id, title,
         description, deadline, priority, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        userId,
        course_id ?? null,
        category_id ?? null,
        title.trim(),
        description ?? null,
        deadline ?? null,
        priority,
        status,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Tugas berhasil ditambahkan.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/tasks/:id
// Mengubah data tugas
export async function updateTask(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID tugas tidak valid.',
      });
    }

    const fields = [
      'title',
      'description',
      'course_id',
      'category_id',
      'deadline',
      'priority',
      'status',
    ];

    const updates = [];
    const values = [];

    for (const field of fields) {
      if (Object.hasOwn(req.body, field)) {
        updates.push(field);
        values.push(req.body[field]);
      }
    }

    if (!updates.length) {
      return res.status(400).json({
        success: false,
        message: 'Tidak ada data yang diperbarui.',
      });
    }

    const current = await pool.query(
      'SELECT id FROM tasks WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (!current.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Tugas tidak ditemukan.',
      });
    }

    if (
      updates.includes('title') &&
      (typeof req.body.title !== 'string' ||
        !req.body.title.trim() ||
        req.body.title.trim().length > 200)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Judul tugas tidak valid.',
      });
    }

    if (
      updates.includes('priority') &&
      !allowedPriorities.includes(req.body.priority)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Prioritas tugas tidak valid.',
      });
    }

    if (
      updates.includes('status') &&
      !allowedStatuses.includes(req.body.status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Status tugas tidak valid.',
      });
    }

    if (
      updates.includes('deadline') &&
      req.body.deadline != null &&
      Number.isNaN(Date.parse(req.body.deadline))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Format deadline tidak valid.',
      });
    }

    for (const field of ['course_id', 'category_id']) {
      if (updates.includes(field)) {
        const value = req.body[field];

        if (value != null && !isValidId(value)) {
          return res.status(400).json({
            success: false,
            message: `ID ${field} tidak valid.`,
          });
        }

        const table = field === 'course_id' ? 'courses' : 'categories';

        const valid = await validateOwnership(table, value, userId);

        if (!valid) {
          return res.status(400).json({
            success: false,
            message: `${field} tidak ditemukan.`,
          });
        }
      }
    }

    const setClauses = updates.map((field, index) => {
      return `${field} = $${index + 1}`;
    });

    // Judul disimpan tanpa spasi di awal/akhir
    const titleIndex = updates.indexOf('title');

    if (titleIndex !== -1) {
      values[titleIndex] = req.body.title.trim();
    }

    setClauses.push('updated_at = CURRENT_TIMESTAMP');

    values.push(id, userId);

    const result = await pool.query(
      `UPDATE tasks
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length - 1}
         AND user_id = $${values.length}
       RETURNING *`,
      values
    );

    return res.status(200).json({
      success: true,
      message: 'Tugas berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/tasks/:id/status
// Mengubah status tugas
export async function updateTaskStatus(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidBody(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Body permintaan tidak valid.',
      });
    }

    const { status } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID tugas tidak valid.',
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status harus pending, in_progress, atau completed.',
      });
    }

    const result = await pool.query(
      `UPDATE tasks
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [status, id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Tugas tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Status tugas berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/tasks/:id
// Menghapus tugas
export async function deleteTask(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'ID tugas tidak valid.',
      });
    }

    const result = await pool.query(
      `DELETE FROM tasks
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [id, userId]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Tugas tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Tugas berhasil dihapus.',
    });
  } catch (err) {
    next(err);
  }
}
