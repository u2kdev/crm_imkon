module.exports = {
  apps: [
    {
      name: 'crm-backend',
      script: 'dist/main.js',
      cwd: '/home/ubuntu/crm',
      env: { NODE_ENV: 'production' },
      autorestart: true,
      // Heap grows ~30 MB/day; a 500M cap forced restarts mid-shift, dropping
      // every operator's phone. Restart nightly at 03:30 Tashkent (server UTC)
      // and keep the cap only as a safety net.
      cron_restart: '30 22 * * *',
      max_memory_restart: '800M',
      error_file: '/home/ubuntu/crm/logs/backend-error.log',
      out_file: '/home/ubuntu/crm/logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
    {
      name: 'crm-frontend',
      script: 'node_modules/.bin/next',
      args: 'start -p 3001',
      cwd: '/home/ubuntu/crm/frontend',
      env: { NODE_ENV: 'production' },
      autorestart: true,
      max_memory_restart: '500M',
      error_file: '/home/ubuntu/crm/logs/frontend-error.log',
      out_file: '/home/ubuntu/crm/logs/frontend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
