import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(express.json());

// Cek apakah server hidup (aman dites tanpa koneksi DB)
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'TaskFlow API berjalan.' });
});

app.use('/api/auth', authRoutes);
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server TaskFlow berjalan di http://localhost:${PORT}`);
});
