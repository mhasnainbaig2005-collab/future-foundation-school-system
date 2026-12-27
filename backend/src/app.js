const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const errorHandler = require('./middlewares/error.middleware');
const firebaseAdmin = require('./config/firebaseAdmin');

const createApp = () => {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
  app.use(express.json());

  // Firebase Auth middleware - verify ID tokens from headers
  app.use((req, res, next) => {
    const idToken = req.headers.authorization?.split(' ')?.[1];
    if (idToken) {
      try {
        const decoded = firebaseAdmin.auth().verifyIdToken(idToken);
        req.user = { uid: decoded.uid, email: decoded.email };
      } catch (err) {
        // Continue without setting req.user - routes can check authentication
      }
    }
    next();
  });

  app.use('/api', routes);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;