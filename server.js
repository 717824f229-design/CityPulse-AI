import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from './server/db/database.js';
import { initWebSocketServer } from './server/websocket.js';

// Route imports
import authRoutes from './server/routes/authRoutes.js';
import departmentRoutes from './server/routes/departmentRoutes.js';
import userRoutes from './server/routes/userRoutes.js';
import complaintRoutes from './server/routes/complaintRoutes.js';
import incidentRoutes from './server/routes/incidentRoutes.js';
import workOrderRoutes from './server/routes/workOrderRoutes.js';
import maintenanceRoutes from './server/routes/maintenanceRoutes.js';
import notificationRoutes from './server/routes/notificationRoutes.js';
import infrastructureRoutes from './server/routes/infrastructureRoutes.js';
import analyticsRoutes from './server/routes/analyticsRoutes.js';
import auditRoutes from './server/routes/auditRoutes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 3000;

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  // Initialize PostgreSQL Database (Embedded PGlite or external DATABASE_URL)
  await initDatabase();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Attach WebSocket server on /ws
  initWebSocketServer(server);

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/work-orders', workOrderRoutes);
  app.use('/api/maintenance', maintenanceRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/infrastructure', infrastructureRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/audit-logs', auditRoutes);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'UP',
      system: 'CityPulse AI',
      timestamp: new Date().toISOString()
    });
  });

  // Serve Frontend
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {}
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[CityPulse AI] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[CityPulse AI] Failed to start server:', err);
  process.exit(1);
});
