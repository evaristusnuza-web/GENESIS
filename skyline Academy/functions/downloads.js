'use strict';

/**
 * Protected digital downloads through short-lived signed URLs.
 */
const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();
const SIGNED_URL_TTL_MS = 60 * 60 * 1000;

/** Requires authenticated user. @param {object} context @returns {string} */
function requireAuth(context) {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Login is required.');
  return context.auth.uid;
}

/** Checks active entitlement query results. @param {FirebaseFirestore.QuerySnapshot} snapshot */
function hasActiveEntitlement(snapshot) {
  const now = Date.now();
  return snapshot.docs.some((doc) => {
    const expiresAt = doc.data().expiresAt;
    return !expiresAt || expiresAt.toMillis() > now;
  });
}

/** Returns a signed download URL if the user owns entitlement. */
exports.getDownloadLink = functions.https.onCall(async (data, context) => {
  const userId = requireAuth(context);
  try {
    const productId = String(data.productId || '');
    if (!productId) throw new functions.https.HttpsError('invalid-argument', 'Product id is required.');

    const entitlementSnapshot = await db.collection('entitlements')
      .where('userId', '==', userId)
      .where('productId', '==', productId)
      .limit(10)
      .get();

    if (entitlementSnapshot.empty || !hasActiveEntitlement(entitlementSnapshot)) {
      throw new functions.https.HttpsError('permission-denied', 'You do not have access to this resource. Please purchase it first.');
    }

    const productSnapshot = await db.collection('products').doc(productId).get();
    if (!productSnapshot.exists || productSnapshot.data().type !== 'digital') {
      throw new functions.https.HttpsError('not-found', 'Digital product not found.');
    }

    const filePath = String(productSnapshot.data().fileUrl || '').replace(/^gs:\/\/[^/]+\//, '');
    if (!filePath.startsWith('digital/')) {
      throw new functions.https.HttpsError('failed-precondition', 'Product file path is invalid.');
    }

    const bucket = admin.storage().bucket();
    const [downloadUrl] = await bucket.file(filePath).getSignedUrl({ action: 'read', expires: Date.now() + SIGNED_URL_TTL_MS });
    await db.collection('downloadLogs').add({ userId, productId, timestamp: admin.firestore.FieldValue.serverTimestamp() });
    return { downloadUrl, expiresInSeconds: SIGNED_URL_TTL_MS / 1000 };
  } catch (error) {
    console.error('getDownloadLink failed:', error);
    if (error instanceof functions.https.HttpsError) throw error;
    throw new functions.https.HttpsError('internal', 'Unable to generate download link.');
  }
});
