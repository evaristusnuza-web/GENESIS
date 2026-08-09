/**
 * SKYLINE ACADEMY configuration.
 * Replace placeholder Firebase values before deployment. Never put Campay username,
 * password, webhook secret, or private API keys in frontend code.
 */
export const APP_CONFIG = Object.freeze({
  appName: 'SKYLINE ACADEMY',
  supportEmail: 'support@skylineacademy.cm',
  currency: 'XAF',
  defaultAvatarInitials: 'SA',
  /** Demo-only invite. Production must validate admin invitations in Cloud Functions. */
  adminInviteCode: 'SKY-ADMIN-2026',
  teacherInviteCode: 'SKY-TEACH-2026',
  campayPublicApiUrl: 'https://api.campay.net/api/',
  shippingFee: 1000,
  depositRatio: 0.5,
  maxQuizQuestions: 20,
  aiDailyMessageLimit: 12,
});

export const FIREBASE_CONFIG = Object.freeze({
  apiKey: 'YOUR_API_KEY',
  authDomain: 'educam.firebaseapp.com',
  projectId: 'educam',
  storageBucket: 'educam.appspot.com',
  messagingSenderId: '123456789',
  appId: 'YOUR_APP_ID',
});

export const CLASS_LEVELS = Object.freeze([
  'FORM_1',
  'FORM_2',
  'FORM_3',
  'FORM_4',
  'FORM_5',
  'LOWER_SIXTH',
  'UPPER_SIXTH',
]);

export const SUBJECTS = Object.freeze([
  'Mathematics',
  'English Language',
  'French',
  'Physics',
  'Chemistry',
  'Biology',
  'Economics',
  'Geography',
  'History',
  'Computer Science',
]);

export const ROUTES = Object.freeze({
  home: '../index.html',
  login: './login.html',
  register: './register.html',
  dashboard: './dashboard.html',
  resources: './resources.html',
  shop: './shop.html',
  cart: './cart.html',
  checkout: './checkout.html',
  flashcards: './flashcards.html',
  quiz: './quiz.html',
  tracker: './tracker.html',
  aiTutor: './ai-tutor.html',
  profile: './profile.html',
  adminDashboard: './admin/dashboard.html',
});

export const STORAGE_KEYS = Object.freeze({
  currentUser: 'skyline.currentUser',
  cart: 'skyline.cart',
  seed: 'skyline.seed.v1',
  studyTimer: 'skyline.studyTimer',
  aiMessages: 'skyline.aiMessages',
});
