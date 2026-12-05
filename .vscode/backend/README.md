# ECROP-zp Backend & Full-Stack Setup Guide

## Architecture Overview
- **Frontend**: Preserved static HTML + `style.css` + additive `app-ui.css` and modular vanilla JS API client (`js/env.js`, `js/api.js`, `js/ui.js`).
- **Backend**: Node.js + Express.js + MongoDB + Mongoose inside `backend/`.
- **Security**: Helmet, CORS allowlist, Rate Limiting, `express-mongo-sanitize`, `bcryptjs` password hashing, JWT authentication, role-based access control (`customer`, `seller`, `admin`), server-side price/stock validation, Cloudinary/safe local uploads, and verified payment flows (COD, Khalti ePayment v2, Stripe Card).

## Prerequisites
1. **Node.js** (v18+ LTS)
2. **MongoDB** (Local MongoDB Community Server OR MongoDB Atlas URI)
3. **Cloudinary Account** (Optional for local fallback; required for cloud image hosting)
4. **Khalti / Stripe Sandbox Keys** (Optional; Cash on Delivery works out of the box)

## Setup Instructions
1. Install backend dependencies:
   ```powershell
   cd backend
   npm install
   ```
2. Create `backend/.env` from `backend/.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `MONGODB_URI`, `JWT_SECRET`, and (optionally) `CLOUDINARY_*`, `KHALTI_SECRET_KEY`, and `STRIPE_SECRET_KEY`.
3. Seed initial crops, categories, buyer requests, and demo accounts:
   ```powershell
   npm run seed
   ```
   Demo credentials created by the seed script:
   - **Admin**: `admin@ecrop-zp.local` / `AdminPassword123!`
   - **Seller**: `seller@ecrop-zp.local` / `SellerPassword123!`
   - **Buyer**: `buyer@ecrop-zp.local` / `BuyerPassword123!`
4. Start the backend server:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5000` in your browser.
5. Run API smoke tests:
   ```powershell
   npm test
   ```
