const path = require('path');

module.exports = {
  apps: [
    {
      name: 'tiveni-backend',
      script: 'src/server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      env: {
        NODE_ENV: 'production',
      },
      out_file: 'logs/pm2-out.log',
      error_file: 'logs/pm2-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'tiveni-backend-exe',
      script: './triveni-backend.exe',
      interpreter: 'none',
      cwd: path.join(__dirname, 'dist'),
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      out_file: 'logs/pm2-out.log',
      error_file: 'logs/pm2-error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
