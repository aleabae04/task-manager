
import { Router } from 'express';

import {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../controllers/courseController.js';

import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

// Semua endpoint Courses wajib menggunakan JWT
router.use(authMiddleware);

router.get('/', getCourses);
router.get('/:id', getCourseById);
router.post('/', createCourse);
router.put('/:id', updateCourse);
router.delete('/:id', deleteCourse);

export default router;