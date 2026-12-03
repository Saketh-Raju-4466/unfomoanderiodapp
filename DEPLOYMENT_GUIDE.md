# UNFOMO Deployment Guide

## Quick Start (Local Development)

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start dev server
npm run dev

# Navigate to http://localhost:3000
```

## Production Deployment

### Option 1: Railway (Recommended - Easiest)

1. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/unfomo.git
   git push -u origin main
   ```

2. **Deploy on Railway**
   - Go to railway.app
   - Connect GitHub repo
   - Set environment variables in Railway dashboard:
     ```
     NODE_ENV=production
     GEMINI_API_KEY=<your-key>
     GEMINI_MODEL=gemini-4-hydrogen
     PORT=3000
     ```
   - Deploy automatically on git push

### Option 2: Render

1. Connect GitHub repo to render.com
2. Build command: `npm install --legacy-peer-deps && npm run build`
3. Start command: `NODE_ENV=production npm start`
4. Set environment variables in dashboard

### Option 3: Fly.io

```bash
npm install -g flyctl
fly launch
fly deploy
```

## Environment Variables (Production)

```
NODE_ENV=production
PORT=3000
GEMINI_API_KEY=<your-api-key>
GEMINI_MODEL=gemini-4-hydrogen
APP_URL=https://your-domain.com
ALLOWED_ORIGINS=https://your-domain.com
SQLITE_DB_PATH=.data/unfomo.db
AI_DAILY_LIMIT=40
```

## Pre-Deployment Checklist

- [ ] Remove `.env` from git (add to .gitignore)
- [ ] Run `npm run build` locally (verify no errors)
- [ ] Run `npm run lint` (TypeScript check)
- [ ] Run `npm run test` (if test suite configured)
- [ ] Verify Gemini API key is active
- [ ] Configure HTTPS (required for production)
- [ ] Set ALLOWED_ORIGINS for CORS
- [ ] Create `.gitignore`:
  ```
  node_modules/
  .env
  dist/
  .data/
  ```

## Database

- SQLite file: `.data/unfomo.db`
- 20 tables with proper constraints
- Automatic schema creation on first run
- Data persists across restarts

## Monitoring

```bash
# Check health
curl https://your-app.com/api/health

# Response:
# { 
#   "status": "ok",
#   "service": "unfomo-api",
#   "database": "connected",
#   "aiConfigured": true
# }
```

## Troubleshooting

### App won't start
- Check NODE_ENV is set
- Verify GEMINI_API_KEY exists
- Check port not in use

### Database errors
- Ensure `.data/` directory writable
- Delete `.data/unfomo.db` to reset

### CORS errors
- Set ALLOWED_ORIGINS correctly
- Verify APP_URL matches domain

## Support

Refer to `FINAL_AUDIT_REPORT.md` for detailed testing results.
