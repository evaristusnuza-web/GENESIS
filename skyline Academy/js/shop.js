/** Store, cart, and checkout frontend logic. */
import { getProducts } from './firestore.js';
import { addToCart, calculateOrder, createOrder, getCart, initiateCampayPayment, removeCartItem, setCart, updateCartQuantity } from './payment.js';
import { escapeHtml, formatCurrency, showToast } from './utils.js';

const shopState = { type: 'all', subject: 'all', category: 'all', classLevel: 'all', search: '' };

/** Initializes shop/cart/checkout based on page markers. */
export function initShop() {
  try {
    if (document.querySelector('[data-product-grid]')) initProductGrid();
    if (document.querySelector('[data-cart-list]')) renderCartPage();
    if (document.querySelector('[data-checkout-form]')) initCheckoutPage();
    document.addEventListener('cart:updated', () => {
      renderCartPage();
      renderCheckoutSummary();
    });
  } catch (error) {
    console.error('Shop init failed:', error);
  }
}

/** Initializes products. */
function initProductGrid() {
  document.querySelectorAll('[data-shop-filter]').forEach((input) => {
    input.addEventListener('change', async () => {
      shopState[input.dataset.shopFilter] = input.value;
      await renderProducts();
    });
  });
  document.querySelectorAll('[data-shop-tab]').forEach((button) => {
    button.addEventListener('click', async () => {
      shopState.type = button.dataset.shopTab;
      await renderProducts();
    });
  });
  renderProducts();
}

/** Renders product grid. */
async function renderProducts() {
  const mount = document.querySelector('[data-product-grid]');
  if (!mount) return;
  const filters = Object.fromEntries(Object.entries(shopState).filter(([, value]) => value !== 'all' && value !== ''));
  const products = await getProducts(filters);
  mount.innerHTML = products.length ? products.map((product) => `
    <article class="card product-card">
      <div class="product-card__media" aria-hidden="true">${product.type === 'digital' ? 'PDF' : '📘'}</div>
      <p><span class="badge ${product.type === 'digital' ? 'badge--primary' : 'badge--accent'}">${product.type}</span></p>
      <h3>${escapeHtml(product.title)}</h3>
      <p class="muted">${escapeHtml(product.description)}</p>
      <p class="product-card__price">${formatCurrency(product.price)}</p>
      <button class="btn" type="button" data-add-product="${product.id}">Add to cart</button>
    </article>`).join('') : '<div class="empty-state">No products found.</div>';
  document.querySelectorAll('[data-add-product]').forEach((button) => {
    button.addEventListener('click', () => {
      const product = products.find((item) => item.id === button.dataset.addProduct);
      addToCart(product);
    });
  });
}

/** Renders cart page. */
function renderCartPage() {
  const mount = document.querySelector('[data-cart-list]');
  if (!mount) return;
  const cart = getCart();
  if (!cart.length) {
    mount.innerHTML = '<div class="empty-state">Your cart is empty. Visit the store to add learning materials.</div>';
    setText('[data-cart-subtotal]', formatCurrency(0));
    return;
  }
  mount.innerHTML = cart.map((item) => `
    <article class="cart-item">
      <div><strong>${escapeHtml(item.title)}</strong><br><span class="badge badge--primary">${item.type}</span></div>
      <label>Qty <input class="input" style="max-width:80px" type="number" min="1" value="${item.quantity}" data-cart-qty="${item.productId}"></label>
      <button class="btn btn--small btn--danger" type="button" data-remove-cart="${item.productId}">Remove</button>
    </article>`).join('');
  const totals = calculateOrder(cart, document.querySelector('[name="deliveryMethod"]:checked')?.value || 'pickup', document.querySelector('[name="paymentPlan"]:checked')?.value || 'full');
  setText('[data-cart-subtotal]', formatCurrency(totals.subtotal));
  setText('[data-cart-total]', formatCurrency(totals.total));
  bindCartControls();
}

/** Binds cart controls. */
function bindCartControls() {
  document.querySelectorAll('[data-cart-qty]').forEach((input) => input.addEventListener('change', () => updateCartQuantity(input.dataset.cartQty, input.value)));
  document.querySelectorAll('[data-remove-cart]').forEach((button) => button.addEventListener('click', () => removeCartItem(button.dataset.removeCart)));
  document.querySelectorAll('[name="deliveryMethod"], [name="paymentPlan"]').forEach((input) => input.addEventListener('change', renderCartPage));
  document.querySelector('[data-clear-cart]')?.addEventListener('click', () => setCart([]));
}

/** Initializes checkout page. */
function initCheckoutPage() {
  renderCheckoutSummary();
  document.querySelectorAll('[name="deliveryMethod"], [name="paymentPlan"]').forEach((input) => input.addEventListener('change', renderCheckoutSummary));
  const form = document.querySelector('[data-checkout-form]');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const formData = new FormData(form);
      if (formData.get('terms') !== 'on') throw new Error('Accept the terms and conditions.');
      const cart = getCart();
      const totals = calculateOrder(cart, formData.get('deliveryMethod'), formData.get('paymentPlan'));
      const order = await createOrder({
        deliveryMethod: formData.get('deliveryMethod'),
        paymentPlan: totals.paymentPlan,
        shippingAddress: {
          name: formData.get('name'),
          phone: formData.get('phone'),
          address: formData.get('address'),
          city: formData.get('city'),
        },
      });
      const payment = await initiateCampayPayment({ orderId: order.id || order.orderId, amount: totals.dueNow, type: totals.paymentPlan === 'deposit_50_50' ? 'deposit' : 'full', method: formData.get('method'), phone: formData.get('phone') });
      showToast(payment.message || 'Payment initiated. Follow the Campay prompt.', 'success');
      if (payment.paymentUrl && payment.paymentUrl !== '#demo-campay-payment') window.location.href = payment.paymentUrl;
    } catch (error) {
      showToast(error.message || 'Checkout failed.', 'danger');
    }
  });
}

/** Renders checkout totals. */
function renderCheckoutSummary() {
  const mount = document.querySelector('[data-checkout-summary]');
  if (!mount) return;
  try {
    const delivery = document.querySelector('[name="deliveryMethod"]:checked')?.value || 'pickup';
    const plan = document.querySelector('[name="paymentPlan"]:checked')?.value || 'full';
    const totals = calculateOrder(getCart(), delivery, plan);
    mount.innerHTML = `
      <div class="summary-row"><span>Subtotal</span><strong>${formatCurrency(totals.subtotal)}</strong></div>
      <div class="summary-row"><span>Shipping</span><strong>${formatCurrency(totals.shippingFee)}</strong></div>
      <div class="summary-row"><span>Payment plan</span><strong>${totals.paymentPlan.replaceAll('_', ' ')}</strong></div>
      <div class="summary-row"><span>Due now</span><strong>${formatCurrency(totals.dueNow)}</strong></div>
      <div class="summary-row summary-row--total"><span>Total</span><strong>${formatCurrency(totals.total)}</strong></div>`;
  } catch (error) {
    mount.innerHTML = `<div class="alert alert--warning">${escapeHtml(error.message)}</div>`;
  }
}

/** @param {string} selector @param {string} value */
function setText(selector, value) {
  const node = document.querySelector(selector);
  if (node) node.textContent = value;
}

initShop();
