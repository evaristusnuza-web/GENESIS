/**
 * Firebase initialization module.
 * Uses CDN ES modules so the frontend stays framework-free.
 */
import { FIREBASE_CONFIG } from './config.js';

const PLACEHOLDER_API_KEY = 'YOUR_API_KEY';
let firebaseServices = null;

/**
 * Checks whether Firebase is configured with real credentials.
 * @returns {boolean}
 */
export function isFirebaseConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey !== PLACEHOLDER_API_KEY);
}

/**
 * Lazily initializes Firebase and returns app services.
 * @returns {Promise<{app: object, auth: object, db: object, storage: object, functions: object}|null>}
 */
export async function getFirebaseServices() {
  try {
    if (!isFirebaseConfigured()) {
      console.info('Firebase placeholders detected. SKYLINE ACADEMY is running in local demo mode.');
      return null;
    }

    if (firebaseServices) return firebaseServices;

    const [{ initializeApp }, { getAuth }, { getFirestore }, { getStorage }, { getFunctions }] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js'),
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js'),
      import('https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js'),
    ]);

    const app = initializeApp(FIREBASE_CONFIG);
    firebaseServices = {
      app,
      auth: getAuth(app),
      db: getFirestore(app),
      storage: getStorage(app),
      functions: getFunctions(app),
    };
    return firebaseServices;
  } catch (error) {
    console.error('Unable to initialize Firebase:', error);
    return null;
  }
}
