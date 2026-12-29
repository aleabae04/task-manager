import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { signToken } from '../utils/jwt.js';

export async function register(req, res, next) {
  const client = await pool.connect();
  try {
    const { name, email, password, student_id, program } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, dan password wajib diisi.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);

    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (name, email, password, student_id, program)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, student_id, program, created_at`,
      [name.trim(), normalizedEmail, passwordHash, student_id || null, program || null]
    );

    const user = userResult.rows[0];

    await client.query(
      `INSERT INTO user_settings (user_id, theme, email_notifications, language)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO NOTHING`,
      [user.id, 'light', true, 'id']
    );

    await client.query('COMMIT');

    const token = signToken({ id: user.id, email: user.email });
    return res.status(201).json({
      success: true,
      token,
      user,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan password wajib diisi.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const result = await pool.query(
      `SELECT id, name, email, password, student_id, program, created_at
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah.',
      });
    }

    const token = signToken({ id: user.id, email: user.email });
    const { password: _removed, ...safeUser } = user;

    return res.status(200).json({
      success: true,
      token,
      user: safeUser,
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, name, email, student_id, program, created_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.',
      });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
}
