'use strict';

/**
 * Firebase Cloud Functions entry point for SKYLINE ACADEMY.
 */
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp();
}

module.exports = {
  ...require('./orders'),
  ...require('./payments'),
  ...require('./webhooks'),
  ...require('./downloads'),
};
