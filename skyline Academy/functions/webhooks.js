'use strict';

/**
 * Campay webhook processing. Verifies signature when configured and updates
 * payment/order statuses from the backend only.
 */
const crypto = require('crypto');
const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();

/**
 * Verifies Campay webhook signature with HMAC SHA256 when secret is configured.
 * @param {object} req
 * @returns {boolean}
 */
function verifyCampaySignature(req) {
  const secret = functions.config().campay?.webhook_secret;
  if (!secret) {
    console.warn('Campay webhook secret is not configured; accepting request for sandbox only.');
    return true;
  }
  const signature = req.get('x-campay-signature') || req.get('x-signature') || '';
  const raw = req.rawBody || Buffer.from(JSON.stringify(req.body));
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

/**
 * Creates entitlements for digital products in a paid order.
 * @param {FirebaseFirestore.Transaction} transaction
 * @param {FirebaseFirestore.DocumentSnapshot} orderSnapshot
 */
function grantDigitalEntitlements(transaction, orderSnapshot) {
  const order = orderSnapshot.data();
  order.items.filter((item) => item.type === 'digital').forEach((item) => {
    const entitlementRef = db.collection('entitlements').doc(`${order.userId}_${item.productId}_${orderSnapshot.id}`);
    transaction.set(entitlementRef, {
      userId: order.userId,
      orderId: orderSnapshot.id,
      productId: item.productId,
      grantedAt: admin.firestore.FieldValue.serverTimestamp(),
      expiresAt: null,
    }, { merge: true });
  });
}

/** Handles Campay webhook callbacks. */
exports.campayWebhook = functions.https.onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  try {
    if (!verifyCampaySignature(req)) {
      res.status(401).send('Invalid signature');
      return;
    }

    const payload = req.body || {};
    const reference = payload.reference || payload.external_reference || payload.operator_reference;
    const providerStatus = String(payload.status || '').toUpperCase();
    if (!reference) {
      res.status(400).send('Missing reference');
      return;
    }

    const paymentQuery = await db.collection('payments').where('campayReference', '==', reference).limit(1).get();
    if (paymentQuery.empty) {
      await db.collection('webhookLogs').add({ provider: 'campay', reference, payload, status: 'payment_not_found', createdAt: admin.firestore.FieldValue.serverTimestamp() });
      res.status(200).send('Payment not found; logged');
      return;
    }

    const paymentSnapshot = paymentQuery.docs[0];
    const payment = paymentSnapshot.data();
    const completed = ['SUCCESSFUL', 'SUCCESS', 'COMPLETED'].includes(providerStatus);
    const failed = ['FAILED', 'CANCELLED', 'EXPIRED'].includes(providerStatus);

    await db.runTransaction(async (transaction) => {
      const paymentRef = paymentSnapshot.ref;
      const orderRef = db.collection('orders').doc(payment.orderId);
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw new Error('Order not found for payment.');
      const order = orderSnapshot.data();

      transaction.update(paymentRef, {
        providerStatus,
        providerReference: payload.operator_reference || payload.transaction_id || null,
        status: completed ? 'completed' : failed ? 'failed' : 'pending',
        completedAt: completed ? admin.firestore.FieldValue.serverTimestamp() : null,
      });

      if (completed) {
        const nextPaymentStatus = payment.type === 'deposit' ? 'deposit_paid' : 'fully_paid';
        transaction.update(orderRef, { paymentStatus: nextPaymentStatus, fulfillmentStatus: order.fulfillmentStatus === 'not_started' ? 'processing' : order.fulfillmentStatus, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        if (nextPaymentStatus === 'fully_paid') grantDigitalEntitlements(transaction, orderSnapshot);
      }
    });

    await db.collection('webhookLogs').add({ provider: 'campay', reference, payload, status: 'processed', createdAt: admin.firestore.FieldValue.serverTimestamp() });
    res.status(200).send('OK');
  } catch (error) {
    console.error('campayWebhook failed:', error);
    await db.collection('webhookLogs').add({ provider: 'campay', payload: req.body || {}, status: 'error', error: error.message, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    res.status(500).send('Webhook processing failed');
  }
});
