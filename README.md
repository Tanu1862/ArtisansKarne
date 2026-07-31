# Artisan’s Corner

Artisan’s Corner is a full-stack MERN multi-vendor marketplace for discovering, selling, and managing handmade products. It combines a responsive buyer storefront with dedicated seller and administrator workspaces, secure JWT authentication, Cloudinary image uploads, and Stripe Payment Element checkout.

> Project status: portfolio/internship project prepared for deployment with Vercel, Render or Railway, MongoDB Atlas, Cloudinary, and Stripe test mode.

## Features

- Responsive marketplace interface for desktop, tablet, and mobile
- Buyer, seller, and administrator roles
- JWT authentication with protected and role-based routes
- Product search, filtering, sorting, and pagination
- Persistent server-backed cart and wishlist
- Multi-vendor product and order management
- Secure Stripe Payment Element checkout
- Cloudinary product-image uploads
- Product ratings and verified-purchase review controls
- Notification center
- Light and dark themes
- Loading, empty, error, and not-found states
- API validation, rate limiting, Helmet, CORS, and centralized error handling

## Buyer Features

- Register, sign in, sign out, and restore an authenticated session
- Browse featured, popular, categorized, and searchable products
- Filter and sort the product catalogue
- View product galleries, seller information, stock, ratings, and reviews
- Add, update, remove, or clear cart items
- Add and remove wishlist items
- Save and update profile and delivery-address information
- Complete checkout through Stripe Payment Element
- View order history, order details, and fulfillment status
- Cancel eligible unpaid orders
- Submit, update, and delete eligible product reviews
- Read account and order notifications

## Seller Features

- Apply to become a seller and create a store profile
- Access seller features after administrator approval
- View dashboard statistics, revenue, orders, and product summaries
- Create, edit, deactivate, and delete owned products
- Upload validated JPEG, PNG, and WebP product images through Cloudinary
- Search and filter seller products
- View orders containing the seller’s products
- Update only the seller-owned items within multi-vendor orders
- Manage store details and seller profile information
- Ownership protection prevents sellers from modifying another seller’s resources

## Admin Features

- View marketplace statistics and dashboard summaries
- List users and update account roles
- Delete eligible user accounts
- Review, approve, reject, or suspend stores
- Moderate products
- View and update orders
- Manage categories
- Create, update, activate, and delete coupons
- Review payment and marketplace reporting information
- Access administrator APIs and pages through admin-only authorization

## Technology Stack

### Frontend

- React 19
- Vite
- React Router
- Redux Toolkit and React Redux
- Axios
- React Hot Toast
- React Icons
- Framer Motion
- Stripe React and Stripe.js
- CSS with responsive media queries

### Backend

- Node.js 20+
- Express
- MongoDB and Mongoose
- JSON Web Tokens
- bcryptjs
- Stripe SDK and signed webhooks
- Cloudinary SDK
- Multer memory uploads
- Helmet
- CORS
- Express Rate Limit

### Deployment

- Vercel — frontend
- Render or Railway — backend
- MongoDB Atlas — database
- Cloudinary — image storage
- Stripe test mode — payments

## Folder Structure

```text
artisans-corner/
├── client/
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   └── product/
│   ├── hooks/
│   ├── pages/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── buyer/
│   │   └── seller/
│   ├── redux/
│   ├── routes/
│   ├── services/
│   ├── store/
│   ├── utils/
│   ├── App.jsx
│   ├── main.jsx
│   └── styles.css
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── uploads/
│   ├── scripts/
│   ├── index.js
│   └── package.json
├── .env.example
├── index.html
├── package.json
├── vercel.json
└── vite.config.js
```

## Local Installation

### Prerequisites

- Node.js 20 or newer
- npm
- A local MongoDB server or MongoDB Atlas cluster
- Cloudinary account
- Stripe account in test mode

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd artisans-corner
```

### 2. Install frontend dependencies

```bash
npm ci
```

### 3. Install backend dependencies

```bash
cd server
npm ci
cd ..
```

### 4. Create environment files

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

Add your own development credentials to those local files. Never commit `.env` files.

### 5. Start the backend

```bash
cd server
npm run dev
```

The API runs on `http://localhost:5000` by default.

### 6. Start the frontend

In another terminal, from the repository root:

```bash
npm run dev
```

The Vite development server runs on `http://localhost:5173` by default.

## Environment Variables

### Frontend — `client/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend API base URL, including `/api` |
| `VITE_STRIPE_PUBLISHABLE_KEY` | For checkout | Stripe test publishable key; safe for browser use |

Example structure:

```text
VITE_API_URL=http://localhost:5000/api
VITE_STRIPE_PUBLISHABLE_KEY=<YOUR_STRIPE_TEST_PUBLISHABLE_KEY>
```

### Backend — `server/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes in production | Runtime environment |
| `PORT` | Optional locally | HTTP port; deployment platforms supply this |
| `MONGO_URI` | Yes | MongoDB connection string |
| `CLIENT_URL` | Yes in production | Comma-separated exact frontend origins allowed by CORS |
| `JWT_SECRET` | Yes | Random secret of at least 32 characters in production |
| `JWT_EXPIRE` | Optional | Token lifetime, such as `7d` |
| `CLOUDINARY_CLOUD_NAME` | Yes in production | Cloudinary cloud identifier |
| `CLOUDINARY_API_KEY` | Yes in production | Backend-only Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes in production | Backend-only Cloudinary secret |
| `STRIPE_SECRET_KEY` | Yes in production | Backend-only Stripe test secret key |
| `STRIPE_WEBHOOK_SECRET` | Yes in production | Stripe webhook signing secret |
| `STRIPE_CURRENCY` | Optional | Payment currency; defaults to `usd` |

Example structure:

```text
NODE_ENV=development
PORT=5000
MONGO_URI=<YOUR_MONGODB_CONNECTION_STRING>
CLIENT_URL=http://localhost:5173
JWT_SECRET=<YOUR_LONG_RANDOM_SECRET>
JWT_EXPIRE=7d
CLOUDINARY_CLOUD_NAME=<YOUR_CLOUD_NAME>
CLOUDINARY_API_KEY=<YOUR_CLOUDINARY_API_KEY>
CLOUDINARY_API_SECRET=<YOUR_CLOUDINARY_API_SECRET>
STRIPE_SECRET_KEY=<YOUR_STRIPE_TEST_SECRET_KEY>
STRIPE_WEBHOOK_SECRET=<YOUR_STRIPE_WEBHOOK_SIGNING_SECRET>
STRIPE_CURRENCY=usd
```

Only `VITE_` variables are exposed to the browser. Never prefix MongoDB, JWT, Cloudinary secret, Stripe secret, or webhook values with `VITE_`.

## Commands

### Frontend commands

Run from the repository root:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm start` | Serve the production build preview on all interfaces |
| `npm run server` | Start the backend directly from the repository root |

### Backend commands

Run from `server/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express with Nodemon |
| `npm start` | Start the production Node process |
| `npm run test:release` | Run disposable buyer/seller/admin API smoke tests |
| `npm run test:payment` | Run the Stripe test-mode checkout smoke test |

## API Overview

The default API prefix is `/api`.

| Module | Base path | Summary |
| --- | --- | --- |
| Health | `/api/health` | Deployment health check |
| Authentication | `/api/auth` | Register, login, logout, and current user |
| Profiles | `/api/users` | Profile, password, and address management |
| Products | `/api/products` | Public catalogue and owned-product operations |
| Cart | `/api/cart` | Cart retrieval and item mutations |
| Wishlist | `/api/wishlist` | Wishlist retrieval and mutations |
| Reviews | `/api/reviews` | Product reviews and buyer review mutations |
| Stores | `/api/store` | Store application, profile, and public store details |
| Categories | `/api/categories` | Public categories and admin management |
| Coupons | `/api/coupons` | Coupon validation and admin management |
| Notifications | `/api/notifications` | User notification management |
| Orders | `/api/orders` | Buyer, seller, and admin order operations |
| Seller | `/api/seller` | Approved-seller dashboard, products, and orders |
| Admin | `/api/admin` | Admin dashboard and marketplace management |
| Uploads | `/api/uploads` | Authenticated Cloudinary image uploads |
| Payments | `/api/payments` | Payment confirmation |
| Stripe webhook | `/api/payments/webhook` | Signed Stripe event processing |

Protected endpoints require:

```text
Authorization: Bearer <JWT>
```

The API rejects malformed tokens, validates resource identifiers, caps pagination limits, and applies role and ownership checks.

## Stripe Setup

1. Open the Stripe Dashboard in test mode.
2. Add the test publishable key to the frontend environment.
3. Add the test secret key to the backend environment.
4. Create a webhook endpoint:

```text
https://<YOUR_BACKEND_DOMAIN>/api/payments/webhook
```

5. Subscribe to:

```text
payment_intent.succeeded
payment_intent.payment_failed
payment_intent.canceled
charge.refunded
```

6. Store the endpoint signing secret as `STRIPE_WEBHOOK_SECRET`.
7. Use only Stripe test cards during development and demonstrations.

Payment amounts are calculated from database product prices on the backend. Successful orders are finalized through verified Stripe payment status and idempotent webhook processing.

## Cloudinary Setup

1. Create a Cloudinary account and cloud.
2. Add the cloud name, API key, and API secret to the backend environment.
3. Keep all Cloudinary secret values out of the frontend.
4. Confirm the seller account has an approved store before testing uploads.

Uploads use `multipart/form-data` with:

- `image` for a single image
- `images` for multiple images

The backend accepts JPEG, PNG, and WebP images, verifies file signatures, limits each file to 5 MB, and accepts at most five images per multiple upload.

## Screenshots

Replace these placeholders with repository-hosted screenshots before submission.

| Screen | Preview |
| --- | --- |
| Home page | `docs/screenshots/home.png` |
| Product catalogue | `docs/screenshots/products.png` |
| Product details | `docs/screenshots/product-details.png` |
| Cart and checkout | `docs/screenshots/checkout.png` |
| Seller dashboard | `docs/screenshots/seller-dashboard.png` |
| Admin dashboard | `docs/screenshots/admin-dashboard.png` |
| Mobile interface | `docs/screenshots/mobile.png` |

Suggested Markdown after adding an image:

```markdown
![Artisan’s Corner home page](docs/screenshots/home.png)
```

## Local Test Accounts

No credentials or seeded privileged accounts are committed to the repository. Create buyer and seller accounts through registration. Provision an administrator only in your local database, then keep those credentials outside source control.

## Deployment Links

- Live frontend: `<VERCEL_FRONTEND_URL>`
- Live backend: `<RENDER_OR_RAILWAY_BACKEND_URL>`
- API health check: `<BACKEND_URL>/api/health`
- GitHub repository: `<GITHUB_REPOSITORY_URL>`
- Demo video: `<DEMO_VIDEO_URL>`

See the deployment instructions in this README for the required Vercel, Render/Railway, Atlas, Cloudinary, and Stripe configuration.

## Known Limitations

- Stripe is configured for test mode until production onboarding is complete.
- Accounts support multiple saved addresses with one normalized default address.
- Password recovery UI exists, but production email delivery requires an email provider and completed reset-token delivery workflow.
- Some reporting and dashboard presentation data may require additional historical records for meaningful charts.
- Automated unit, integration, and end-to-end test coverage is not yet comprehensive.
- Stripe checkout remains in controlled pending-payment mode until genuine Stripe test keys replace local placeholders.
- Vercel preview domains must be explicitly trusted by backend CORS or use a stable preview domain.
- Real-world tax, shipping-carrier, payout, dispute, and refund automation requires further integration.

## Future Improvements

- Email verification and complete password-reset delivery
- Multiple shipping and billing addresses
- Seller payouts and commission settlement
- Shipping-carrier rates, labels, and tracking integrations
- Tax calculation by buyer location
- Product variants and inventory per variant
- Real-time chat and notification delivery
- Recommendation and personalization engine
- Expanded analytics and downloadable reports
- Accessibility audits and automated browser testing
- Comprehensive unit, integration, and end-to-end test suites
- CI/CD checks for builds, tests, linting, and dependency advisories
- Progressive Web App and offline browsing support

## Deployment Summary

### Vercel

- Root Directory: repository root
- Install Command: `npm ci`
- Build Command: `npm run build`
- Output Directory: `dist`
- Required variables: `VITE_API_URL`, `VITE_STRIPE_PUBLISHABLE_KEY`

The included `vercel.json` provides the React Router SPA fallback.

### Render or Railway

- Root Directory: `server`
- Install Command: `npm ci`
- Start Command: `npm start`
- Health Check Path: `/api/health`
- Required services: MongoDB Atlas, Cloudinary, and Stripe test mode

Deploy the backend first, set the Vercel API URL, then add the final Vercel origin to backend `CLIENT_URL`.

## Author

**Name:** `Tanveer Mujawar`  
**Role:** MERN Stack Developer 
**Email:** `Mujawar1862@gmail.com`  
**GitHub:** `Tanu1862`  
**LinkedIn:** `https://www.linkedin.com/in/tanveer-mujawar-41a97b314/`

## License

Add the intended project license before public distribution. If this is an internship or academic submission, confirm the required licensing terms with the organization.
