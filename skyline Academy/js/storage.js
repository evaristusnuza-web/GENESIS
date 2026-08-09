/**
 * Firebase Storage helpers. Digital downloads must use signed Cloud Function URLs;
 * frontend never reads /digital files directly.
 */
import { getFirebaseServices } from './firebase-init.js';
import { showToast } from './utils.js';

const MAX_UPLOAD_MB = 30;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_DIGITAL_TYPES = ['application/pdf'];

/**
 * Validates upload files before sending them to Firebase Storage.
 * @param {File} file
 * @param {'image'|'digital'} type
 */
export function validateUpload(file, type) {
  if (!file) throw new Error('Choose a file to upload.');
  const maxBytes = MAX_UPLOAD_MB * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(`File must be smaller than ${MAX_UPLOAD_MB}MB.`);
  const allowed = type === 'image' ? ALLOWED_IMAGE_TYPES : ALLOWED_DIGITAL_TYPES;
  if (!allowed.includes(file.type)) throw new Error(type === 'image' ? 'Upload JPG, PNG, or WEBP images only.' : 'Upload PDF files only.');
}

/**
 * Uploads a file to public product images or private digital path.
 * @param {File} file
 * @param {'image'|'digital'} type
 * @returns {Promise<string>}
 */
export async function uploadProductAsset(file, type = 'image') {
  try {
    validateUpload(file, type);
    const services = await getFirebaseServices();
    if (!services) {
      showToast('Demo mode: upload validated but not sent to Firebase.', 'warning');
      return `${type}/${Date.now()}-${file.name}`;
    }
    const { ref, uploadBytes, getDownloadURL } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js');
    const path = type === 'image' ? `products/${Date.now()}-${file.name}` : `digital/${Date.now()}-${file.name}`;
    const snapshot = await uploadBytes(ref(services.storage, path), file, { contentType: file.type });
    return type === 'image' ? getDownloadURL(snapshot.ref) : path;
  } catch (error) {
    console.error('Upload failed:', error);
    throw error;
  }
}

/**
 * Requests a signed URL from Cloud Functions for entitled digital files.
 * @param {string} productId
 * @returns {Promise<string|null>}
 */
export async function getProtectedDownloadLink(productId) {
  try {
    if (!productId) throw new Error('Missing product id.');
    const services = await getFirebaseServices();
    if (!services) {
      showToast('Demo signed URL created. Production checks entitlements in Cloud Functions.', 'warning');
      return `#signed-demo-download-${encodeURIComponent(productId)}`;
    }
    const { httpsCallable } = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js');
    const callable = httpsCallable(services.functions, 'getDownloadLink');
    const result = await callable({ productId });
    return result.data.downloadUrl;
  } catch (error) {
    console.error('Download link failed:', error);
    showToast(error.message || 'You do not have access to this file.', 'danger');
    return null;
  }
}
