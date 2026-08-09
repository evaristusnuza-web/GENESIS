'use strict';

/**
 * Campay payment initiation and admin cash balance confirmation.
 */
const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();
const CAMPAY_COLLECT_ENDPOINT = 'https://api.campay.net/api/collect/';

/** @param {object} context @returns {string} */
function requireAuth(context) {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Login is required.');
  return context.auth.uid;
}

/** @param {object} context */
function requireAdmin(context) {
  if (!context.auth?.token?.role || context.auth.token.role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin access required.');
  }
}

/**
 * Computes payable amount for full, deposit, or balance payments.
 * @param {object} order
 * @param {'full'|'deposit'|'balance'} type
 * @returns {number}
 */
function getPaymentAmount(order, type) {
  if (type === 'deposit') return Number(order.depositDue || 0);
  if (type === 'balance') return Number(order.balanceDue || 0);
  return Number(order.total || 0);
}

/** Initiates Campay payment. */
exports.initiateCampayPayment = functions.https.onCall(async (data, context) => {
  const userId = requireAuth(context);
  try {
    const orderId = String(data.orderId || '');
    const type = String(data.type || 'full');
    const phone = String(data.phone || '').replace(/\s+/g, '');
    const method = String(data.method || 'campay_momo');
    if (!orderId || !phone) throw new functions.https.HttpsError('invalid-argument', 'Order and phone are required.');
    if (!['full', 'deposit', 'balance'].includes(type)) throw new functions.https.HttpsError('invalid-argument', 'Invalid payment type.');
    if (!['campay_momo', 'campay_orange'].includes(method)) throw new functions.https.HttpsError('invalid-argument', 'Card payments are not supported. Use MoMo or Orange Money.');

    const orderRef = db.collection('orders').doc(orderId);
    const orderSnapshot = await orderRef.get();
    if (!orderSnapshot.exists) throw new functions.https.HttpsError('not-found', 'Order not found.');
    const order = orderSnapshot.data();
    if (order.userId !== userId) throw new functions.https.HttpsError('permission-denied', 'This order does not belong to you.');

    if (order.paymentStatus === 'fully_paid') {
      throw new functions.https.HttpsError('already-exists', 'This order is already fully paid.');
    }
    if (type === 'deposit' && order.paymentStatus !== 'unpaid') {
      throw new functions.https.HttpsError('failed-precondition', 'Deposit can only be paid on an unpaid order.');
    }
    if (type === 'balance' && order.paymentStatus !== 'deposit_paid') {
      throw new functions.https.HttpsError('failed-precondition', 'Balance is due only after deposit payment.');
    }

    const amount = getPaymentAmount(order, type);
    if (amount <= 0) throw new functions.https.HttpsError('failed-precondition', 'Nothing is due for this payment type.');

    const paymentRef = db.collection('payments').doc();
    const campayPayload = {
      amount,
      currency: 'XAF',
      from: phone,
      description: `SKYLINE ACADEMY ${type} payment for order ${orderId}`,
      external_reference: paymentRef.id,
    };

    const campayToken = functions.config().campay?.token;
    let campayResponse = { reference: paymentRef.id, payment_url: null, status: 'PENDING' };
    if (campayToken) {
      const response = await fetch(CAMPAY_COLLECT_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Token ${campayToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(campayPayload),
      });
      if (!response.ok) throw new Error(`Campay request failed: ${response.status}`);
      campayResponse = await response.json();
    }

    await paymentRef.set({
      orderId,
      userId,
      type,
      amount,
      method,
      status: 'pending',
      campayReference: campayResponse.reference || paymentRef.id,
      providerReference: campayResponse.operator_reference || null,
      providerStatus: campayResponse.status || 'PENDING',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      completedAt: null,
    });

    return { paymentId: paymentRef.id, reference: campayResponse.reference, paymentUrl: campayResponse.payment_url || null };
  } catch (error) {
    console.error('initiateCampayPayment failed:', error);
    if (error instanceof functions.https.HttpsError) throw error;
    throw new functions.https.HttpsError('internal', 'Unable to initiate payment.');
  }
});

/** Admin-only cash balance confirmation for physical delivery. */
exports.confirmCashBalance = functions.https.onCall(async (data, context) => {
  requireAdmin(context);
  try {
    const orderId = String(data.orderId || '');
    if (!orderId) throw new functions.https.HttpsError('invalid-argument', 'Order id is required.');
    const orderRef = db.collection('orders').doc(orderId);
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw new functions.https.HttpsError('not-found', 'Order not found.');
      const order = orderSnapshot.data();
      const amount = Number(order.balanceDue || 0);
      const paymentRef = db.collection('payments').doc();
      transaction.set(paymentRef, {
        orderId,
        userId: order.userId,
        type: 'balance',
        amount,
        method: 'cash',
        status: 'completed',
        campayReference: null,
        providerReference: `cash_${paymentRef.id}`,
        providerStatus: 'COMPLETED',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      transaction.update(orderRef, { paymentStatus: 'fully_paid', updatedAt: admin.firestore.FieldValue.serverTimestamp() });
    });
    return { ok: true };
  } catch (error) {
    console.error('confirmCashBalance failed:', error);
    if (error instanceof functions.https.HttpsError) throw error;
    throw new functions.https.HttpsError('internal', 'Unable to confirm cash balance.');
  }
});
