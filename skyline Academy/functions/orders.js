'use strict';

/**
 * Order creation callable. All prices, product publication, stock, cart rules,
 * and payment plans are validated server-side.
 */
const functions = require('firebase-functions');
const admin = require('firebase-admin');

const db = admin.firestore();
const SHIPPING_FEE = 1000;
const DEPOSIT_RATIO = 0.5;
const ALLOWED_DELIVERY = new Set(['pickup', 'shipping']);

/**
 * Validates auth context.
 * @param {object} context
 * @returns {string}
 */
function requireAuth(context) {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Login is required.');
  }
  return context.auth.uid;
}

/**
 * Enforces payment plan business rules.
 * @param {Array<object>} items
 * @param {'pickup'|'shipping'} deliveryMethod
 * @param {'full'|'deposit_50_50'} preferredPlan
 * @returns {'full'|'deposit_50_50'}
 */
function validatePaymentPlan(items, deliveryMethod, preferredPlan) {
  const hasDigital = items.some((item) => item.type === 'digital');
  const hasPhysical = items.some((item) => item.type === 'physical');
  if (hasDigital && hasPhysical) {
    throw new functions.https.HttpsError('failed-precondition', 'Cannot mix digital and physical items. Please checkout separately.');
  }
  if (hasDigital) return 'full';
  if (hasPhysical && deliveryMethod === 'pickup') return 'full';
  if (hasPhysical && deliveryMethod === 'shipping') return preferredPlan === 'full' ? 'full' : 'deposit_50_50';
  throw new functions.https.HttpsError('invalid-argument', 'Invalid cart item types.');
}

/**
 * Creates an order after validating product data from Firestore.
 */
exports.createOrder = functions.https.onCall(async (data, context) => {
  const userId = requireAuth(context);
  try {
    const requestedItems = Array.isArray(data.items) ? data.items : [];
    if (!requestedItems.length) throw new functions.https.HttpsError('invalid-argument', 'Cart is empty.');
    if (!ALLOWED_DELIVERY.has(data.deliveryMethod)) throw new functions.https.HttpsError('invalid-argument', 'Invalid delivery method.');

    const productRefs = requestedItems.map((item) => db.collection('products').doc(String(item.productId)));
    const productSnapshots = await db.getAll(...productRefs);
    const items = [];
    let subtotal = 0;

    productSnapshots.forEach((snapshot, index) => {
      if (!snapshot.exists || snapshot.data().published !== true) {
        throw new functions.https.HttpsError('not-found', 'One or more products are unavailable.');
      }
      const product = snapshot.data();
      const quantity = Math.max(1, Number(requestedItems[index].quantity || 1));
      if (product.type === 'physical' && Number(product.stock) < quantity) {
        throw new functions.https.HttpsError('failed-precondition', `${product.title} is out of stock.`);
      }
      const price = Number(product.price);
      subtotal += price * quantity;
      items.push({ productId: snapshot.id, title: product.title, type: product.type, quantity, price });
    });

    const paymentPlan = validatePaymentPlan(items, data.deliveryMethod, data.paymentPlan);
    const hasPhysical = items.some((item) => item.type === 'physical');
    const shippingFee = hasPhysical && data.deliveryMethod === 'shipping' ? SHIPPING_FEE : 0;
    const total = subtotal + shippingFee;
    const depositDue = paymentPlan === 'deposit_50_50' ? Math.ceil(total * DEPOSIT_RATIO) : 0;
    const balanceDue = paymentPlan === 'deposit_50_50' ? total - depositDue : 0;

    const order = {
      userId,
      items,
      subtotal,
      shippingFee,
      total,
      paymentPlan,
      depositDue,
      balanceDue,
      paymentStatus: 'unpaid',
      fulfillmentStatus: 'not_started',
      deliveryMethod: data.deliveryMethod,
      shippingAddress: data.shippingAddress || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const orderRef = await db.collection('orders').add(order);
    return { orderId: orderRef.id, ...order };
  } catch (error) {
    console.error('createOrder failed:', error);
    if (error instanceof functions.https.HttpsError) throw error;
    throw new functions.https.HttpsError('internal', 'Unable to create order.');
  }
});

exports._private = { validatePaymentPlan };
