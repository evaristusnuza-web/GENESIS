# SKYLINE ACADEMY

A framework-free educational web application for Cameroonian students from Form 1 to Upper Sixth, including GCE O Level and A Level preparation.

## What is included

- Pure HTML, CSS, and JavaScript frontend.
- Firebase-ready Authentication, Firestore, Storage, Functions structure.
- Admin CMS pages protected by a demo special code and designed for Firebase custom claims in production.
- Student dashboard, resources library, shop, cart, checkout, flashcards, quizzes, tracker, AI tutor, and profile.
- Campay Mobile Money / Orange Money Cloud Function stubs with strict order/payment rules.
- Firestore and Storage rules that block direct private digital downloads.

## Demo access codes

These are frontend demo codes only. In production, set Firebase custom claims from trusted backend code.

- Admin: `SKY-ADMIN-2026`
- Teacher: `SKY-TEACH-2026`

## Local preview

From the repository root:

```bash
cd "skyline Academy"
python3 -m http.server 8000 --bind 0.0.0.0
```

Open `http://localhost:8000` or the Arena live preview URL.

## Firebase setup

1. Replace placeholder values in `js/config.js`.
2. Install Firebase CLI and dependencies:

```bash
npm install -g firebase-tools
cd "skyline Academy"/functions
npm install
```

3. Configure Campay secrets for functions. Do not expose username/password in frontend code.

```bash
firebase functions:config:set campay.token="YOUR_CAMPAY_TOKEN" campay.webhook_secret="YOUR_WEBHOOK_SECRET"
```

4. Deploy:

```bash
cd "skyline Academy"
firebase deploy
```

## Security notes

- Do not trust frontend payment status.
- Only Cloud Functions/webhooks update `orders.paymentStatus`, `orders.fulfillmentStatus`, and `payments.status`.
- Digital files under `/digital` are never readable directly from Firebase Storage.
- Downloads must go through `getDownloadLink`, which verifies entitlements and issues a one-hour signed URL.
- Do not allow mixed digital and physical carts.
- Campay only supports MTN MoMo and Orange Money in this MVP; card payments are intentionally absent.
