const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const session = require('express-session');

const config = require('./config/env');
const apiRoutes = require('./routes/api');
const webRoutes = require('./routes/web');

function createApp() {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.resolve(__dirname, '../views'));

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(morgan(config.env === 'test' ? 'tiny' : 'dev'));
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));
  app.use(cookieParser());
  app.use(
    session({
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: { maxAge: 120 * 60 * 1000 },
    })
  );

  // Serve uploaded files and existing public assets
  app.use('/storage', express.static(path.resolve(__dirname, '../public/storage')));
  app.use('/images', express.static(path.resolve(__dirname, '../../public/images')));
  app.use(express.static(path.resolve(__dirname, '../public')));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'ijobhunt-nodejs-backend' });
  });

  app.use('/api', apiRoutes);
  app.use('/', webRoutes);

  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({
      status: false,
      message: err.message || 'Internal Server Error',
    });
  });

  return app;
}

module.exports = { createApp };
