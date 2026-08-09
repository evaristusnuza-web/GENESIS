/**
 * Cart, order validation, and Campay payment frontend integration.
 * Authoritative payment status changes happen only in Cloud Functions/webhooks.
 */
import { APP_CONFIG, STORAGE_KEYS } from './config.js';
import { createDemoOrder } from './firestore.js';
import { formatCurrency, getCurrentUser, isValidCameroonPhone, readStore, showToast, writeStore } from './utils.js';
import { getFirebaseServices } from './firebase-init.js';

/** Gets cart items from localStorage. @returns {Array<object>} */
export function getCart() {
  return readStore(STORAGE_KEYS.cart, []);
}

/** Saves cart. @param {Array<object>} items */
export function setCart(items) {
  writeStore(STORAGE_KEYS.cart, Array.isArray(items) ? items : []);
  document.dispatchEvent(new CustomEvent('cart:updated'));
}

/**
 * Adds a product to cart while preventing mixed digital/physical carts.
 * @param {object} product
 */
export function addToCart(product) {
  try {
    if (!product?.id || !product.type) throw new Error('Invalid product.');
    const cart = getCart();
    const existingTypes = new Set(cart.map((item) => item.type));
    if (existingTypes.size && !existingTypes.has(product.type)) {
      throw new Error('Cannot mix digital and physical items. Please checkout separately.');
    }
    const existing = cart.find((item) => item.productId === product.id);
    if (existing) existing.quantity += 1;
    else cart.push({ productId: product.id, title: product.title, type: product.type, quantity: 1, price: Number(product.price), stock: product.stock ?? null });
    setCart(cart);
    showToast(`${product.title} added to cart.`, 'success');
  } catch (error) {
    showToast(error.message || 'Could not add product.', 'danger');
  }
}

/**
 * Updates cart item quantity.
 * @param {string} productId
 * @param {number} quantity
 */
export function updateCartQuantity(productId, quantity) {
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  setCart(getCart().map((item) => item.productId === productId ? { ...item, quantity: safeQuantity } : item));
}

/** Removes item from cart. @param {string} productId */
export function removeCartItem(productId) {
  setCart(getCart().filter((item) => item.productId !== productId));
}

/**
 * Calculates cart totals and payment rules.
 * @param {Array<object>} items
 * @param {'pickup'|'shipping'} deliveryMethod
 * @param {'full'|'deposit_50_50'} preferredPlan
 * @returns {object}
 */
export function calculateOrder(items, deliveryMethod = 'pickup', preferredPlan = 'full') {
  if (!Array.isArray(items) || !items.length) throw new Error('Your cart is empty.');
  const hasDigital = items.some((item) => item.type === 'digital');
  const hasPhysical = items.some((item) => item.type === 'physical');
  if (hasDigital && hasPhysical) throw new Error('Cannot mix digital and physical items. Please checkout separately.');
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const shippingFee = hasPhysical && deliveryMethod === 'shipping' ? APP_CONFIG.shippingFee : 0;
  const total = subtotal + shippingFee;
  let paymentPlan = 'full';
  if (hasPhysical && deliveryMethod === 'shipping' && preferredPlan === 'deposit_50_50') paymentPlan = 'deposit_50_50';
  if (hasDigital || deliveryMethod === 'pickup') paymentPlan = 'full';
  const depositDue = paymentPlan === 'deposit_50_50' ? Math.ceil(total * APP_CONFIG.depositRatio) : 0;
  const balanceDue = paymentPlan === 'deposit_50_50' ? total - depositDue : 0;
  return { subtotal, shippingFee, total, paymentPlan, depositDue, balanceDue, dueNow: paymentPlan === 'deposit_50_50' ? depositDue : total };
}

/**
 * Creates order through Cloud Function or demo fallback.
 * @param {object} checkout
 * @returns {Promise<object>}
 */
export async function createOrder(checkout) {
  try {
    const user = getCurrentUser();
    if (!user) throw new Error('Please login before checkout.');
    const cart = getCart();
    const totals = calculateOrder(cart, checkout.deliveryMethod, checkout.paymentPlan);
    const payload = { userId: user.uid, items: cart, ...totals, ...checkout, paymentStatus: 'unpaid', fulfillmentStatus: 'not_started' };

    const services = await getFirebaseServices();
    if (services) {
      const { httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js');
      const result = await httpsCallable(services.functions, 'createOrder')(payload);
      return result.data;
    }
    return createDemoOrder(payload);
  } catch (error) {
    console.error('Order creation failed:', error);
    throw error;
  }
}

/**
 * Initiates Campay payment through backend.
 * @param {object} paymentPayload
 * @returns {Promise<object>}
 */
export async function initiateCampayPayment(paymentPayload) {
  try {
    if (!isValidCameroonPhone(paymentPayload.phone)) throw new Error('Enter a valid Cameroon MoMo/Orange Money phone number.');
    const services = await getFirebaseServices();
    if (services) {
      const { httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js');
      const result = await httpsCallable(services.functions, 'initiateCampayPayment')(paymentPayload);
      return result.data;
    }
    return {
      reference: `demo_${Date.now()}`,
      paymentUrl: '#demo-campay-payment',
      message: `Demo payment request for ${formatCurrency(paymentPayload.amount)} created.`,
    };
  } catch (error) {
    console.error('Payment initiation failed:', error);
    throw error;
  }
}
