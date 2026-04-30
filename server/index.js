import express from 'express';
import cors from 'cors';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import apiRoutes from '../routes/api.js';
import { logger } from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.info('HTTP', `${req.method} ${req.path}`, {
      status: res.statusCode,
      elapsedMs: Date.now() - start
    });
  });
  next();
});

// Serve frontend
app.use(express.static(join(__dirname, '..', 'public')));

// API routes
app.use('/api', apiRoutes);

// Malformed JSON handler
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON in request body',
      message: 'Please ensure the request body is valid JSON.'
    });
  }
  logger.error('Server', 'Unhandled error', { error: err.message });
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║                                                  ║
║   🏥 MEDCHAIN AI — Clinical Conflict Resolver    ║
║                                                  ║
║   Server:    http://localhost:${PORT}               ║
║   API Base:  http://localhost:${PORT}/api            ║
║   Health:    http://localhost:${PORT}/api/health     ║
║                                                  ║
║   ⚠️  SYNTHETIC DATA ONLY — NOT MEDICAL ADVICE   ║
║                                                  ║
╚══════════════════════════════════════════════════╝
  `);
  logger.info('Server', `MedChain AI started on port ${PORT}`);
});

export default app;
