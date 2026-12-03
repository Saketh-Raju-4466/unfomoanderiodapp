import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createApiApp } from './server/app.ts';
import { getDb } from './server/db/database.ts';

async function startServer() {
  // Initialize SQLite schema and JOMO challenge catalog
  getDb();

  const app = createApiApp();
  const PORT = Number(process.env.PORT) || 3000;

  // Serve static frontend files from dist/
  const distDir = path.resolve(process.cwd(), 'dist');
  app.use(express.static(distDir));
  
  // Catch-all route to serve index.html for client-side routing
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UNFOMO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start UNFOMO server:', err);
  process.exit(1);
});
