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


// CORS configuration for mobile compatibility
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      'http://localhost:5173',
      'http://localhost:3000',
      'https://hireshield-app-e9bbd.web.app',
      'https://hireshield-app-e9bbd.firebaseapp.com',
      'https://hireshield.web.app',
      'https://hireshield.firebaseapp.com',
      // Render/Prod origins via env (comma-separated)
      ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map(s => s.trim()) : [])
    ];
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    // Allow mobile app origins (common patterns)
    if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
      return callback(null, true);
    }
    
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'x-requested-with',
    'Accept',
    'Origin',
    'X-Requested-With',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers'
  ],
  exposedHeaders: ['Authorization'],
  optionsSuccessStatus: 200,
  preflightContinue: false
};

// Middleware
app.use(cors(corsOptions));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/2fa', twoFARoutes);
app.use('/api/files', fileRoutes);
app.use('/api/service-requests', serviceRequestRoutes);

// Root - simple info page (helps avoid Render default CSP error page)
app.get('/', (req, res) => {
  res.type('text/plain').send('HireShield Backend is running. Try /api/health');
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    mobileCompatible: true
  });
});

// Mobile-specific health check
app.get('/api/mobile/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Mobile server is running',
    timestamp: new Date().toISOString(),
    cors: 'enabled',
    mobile: true
  });
});

// Handle preflight requests for mobile
app.options('*', (req, res) => {
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-requested-with');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.sendStatus(200);
});

// JSON 404 handler (prevents Render proxy HTML with strict CSP)
app.use((req, res) => {
  res.status(404).json({ message: 'Not Found', path: req.originalUrl });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});

