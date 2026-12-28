// PM2 process file for the Albatros demo on a shared VPS (no root, no Docker group).
// Start:   pm2 start deploy/ecosystem.config.cjs && pm2 save
// Logs:    pm2 logs albatros-api
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const logs = path.join(root, 'data/logs');

module.exports = {
  apps: [
    {
      name: 'albatros-db',
      // Dedicated PostgreSQL 16 cluster owned by this user, bound to 127.0.0.1:5433 only.
      script: '/usr/lib/postgresql/16/bin/postgres',
      args: ['-D', path.join(root, 'data/postgres')],
      interpreter: 'none',
      cwd: root,
      autorestart: true,
      restart_delay: 3000,
      kill_timeout: 15000, // SIGINT = PostgreSQL fast shutdown
      out_file: path.join(logs, 'db.out.log'),
      error_file: path.join(logs, 'db.err.log'),
      merge_logs: true,
      time: true,
    },
    {
      name: 'albatros-api',
      script: path.join(root, 'apps/api/dist/server.js'),
      cwd: path.join(root, 'apps/api'),
      node_args: '--enable-source-maps',
      env: { NODE_ENV: 'production', PORT: '4100', HOST: '127.0.0.1' },
      autorestart: true,
      restart_delay: 3000,
      max_memory_restart: '350M',
      kill_timeout: 8000,
      out_file: path.join(logs, 'api.out.log'),
      error_file: path.join(logs, 'api.err.log'),
      merge_logs: true,
      time: true,
    },
    {
      name: 'albatros-tunnel',
      // HTTPS entry point until an nginx vhost + DNS record are available (see docs/DEPLOYMENT.md).
      script: path.join(root, 'deploy/tunnel.sh'),
      interpreter: 'bash',
      cwd: root,
      autorestart: true,
      restart_delay: 5000,
      out_file: path.join(logs, 'tunnel.out.log'),
      error_file: path.join(logs, 'tunnel.err.log'),
      merge_logs: true,
      time: true,
    },
  ],
};
