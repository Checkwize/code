import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import twoFARoutes from './routes/2fa.js';
import fileRoutes from './routes/files.js';
import serviceRequestRoutes from './routes/serviceRequests.js';
import './firebaseAdmin.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/2fa', twoFARoutes);
app.use('/api/files', fileRoutes);
app.use('/api/service-requests', serviceRequestRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});