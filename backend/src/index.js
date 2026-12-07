import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import axios from 'axios';
import mongoose from 'mongoose';

import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import './models/index.js'; // registers all Mongoose models

import authRoutes from './routes/authRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

const DB_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'backend',
    environment: env.nodeEnv,
    database: DB_STATES[mongoose.connection.readyState] || 'unknown',
    models: mongoose.modelNames(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health/ai', async (_req, res) => {
  try {
    const { data } = await axios.get(`${env.aiServiceUrl}/health`, { timeout: 5000 });
    res.json({ status: 'ok', aiService: data });
  } catch (err) {
    res.status(502).json({
      status: 'error',
      message: 'AI service is not reachable',
      detail: err.message,
    });
  }
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use((req, res) => {
  res.status(404).json({ status: 'error', message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal server error',
  });
});

async function start() {
  await connectDB();
  const server = app.listen(env.port, () => {
    console.log(`[server] Backend listening on port ${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});