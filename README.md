# Sapthagiri Poultry

Wholesale customer ledger (weight-based billing by chicken type, running balance, WhatsApp bill sending, farmer purchases, daily closing-stock tracking) plus a separate retail billing module (broiler chicken, farm chicken, eggs, masala packets, ready chicken). Multi-user: the login you seed below becomes the main user, who can add other logins from the "Users" page. Each login gets its own private, empty workspace (farmers, customers, purchases, sales, closing, expenditure, retail — none of it is shared between users).

Stack: Node.js + Express + MongoDB (backend), React + Vite (frontend), JWT auth.

## 1. Backend setup

```
cd backend
npm install
cp .env.example .env
```

Edit `.env`:
- `MONGO_URI` — your MongoDB connection string (local `mongodb://127.0.0.1:27017/poultry_wholesale`, or an Atlas URI)
- `JWT_SECRET` — any long random string
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` — the login you'll use

Create the admin login (run once, and again anytime you want to change the password):
```
npm run seed:admin
```

Seed the default retail products (Broiler Chicken, Farm Chicken, Eggs, Masala Packet, Ready Chicken) — safe to run once, skips if products already exist:
```
npm run seed:retail-products
```

Start the API:
```
npm run dev      # with auto-reload
# or
npm start
```
Runs on `http://localhost:5000`.

## 2. Frontend setup

```
cd frontend
npm install
cp .env.example .env
npm run dev
```
Runs on `http://localhost:5173` and proxies `/api` to the backend. Log in with the admin username/password you seeded.

## 3. How it works

### Wholesale — nav order: Overview → Purchases → Customers → Closing

- **Overview** — Today/This week/This month/Custom: kg sold, billed, collected in that window, plus all-time total outstanding and the customers who owe the most.
- **Purchases** — log chicken/feed bought from a farmer: date, farmer name, chicken type (Broiler/Farm/Nati/Feed), quantity (kg), rate/kg. Purchase log below shows amount per entry.
- **Customers** — each customer's page (with a searchable sidebar listing every other customer, so you can jump between them without going back to the list) has:
  - **Ledger entries**, two types: **Chicken given (sale)** — chicken type, weight (kg) × rate/kg, minus an optional discount (flat ₹ or %); and **Payment received** — amount paid.
  - **Balance** = total billed − total paid, calculated live (never stored/stale).
  - Its own range-filtered "Activity overview".
  - **Send bill via WhatsApp** — opens a `wa.me` link with totals, balance, and last 5 ledger entries. Needs a phone number on file. Assumes Indian numbers (+91) unless a country code is already present.
- **Closing** — per chicken type (tab selector: Broiler/Farm/Nati/Feed), for each date in the chosen window:
  - **Purchased** and **Sold** — auto-computed from Purchases and wholesale sales for that type.
  - **Closing qty** (book figure) = previous day's actual closing + that day's purchases − that day's sold.
  - **Actual closing** and **Rate** — entered by hand, saved per row.
  - **Amount** = actual closing × rate.
  - **Weight loss %** = (closing qty − actual closing) ÷ (that day's purchase + previous day's actual closing).

### Retail
- **Products** — seeded defaults (editable via `/api/retail/products`): Broiler Chicken, Farm Chicken, Eggs, Masala Packet, Ready Chicken, each with a unit and default rate.
- **New bill** — add multiple product lines (qty × rate, editable), plus a whole-bill discount (flat ₹ or %). Optional walk-in customer name/phone. "Save & send via WhatsApp" sends an itemized message the same way as wholesale.
- **Retail overview** — revenue, bill count, average bill value, and a by-product breakdown (quantity + revenue), fully separate from wholesale numbers.

### Expenditure
- **Types** — each is Profitable or Non-profitable, and can have optional **subcategories** (e.g. Labour → Labour 1, Labour 2). A subcategory follows its type's category, and its amounts are included in the type's total.
- **Deleting a subcategory** keeps its entries under the type with no subcategory. Deleting a type deletes its subcategories and all its entries.

## 4. Deploying

- Backend: any Node host (Render, Railway, a VPS) + MongoDB Atlas free tier. Set the same env vars there.
- Frontend: `npm run build` in `frontend/` produces `dist/` — deploy as a static site (Netlify, Vercel, or served by the backend). Point `VITE_API_URL` at your deployed backend's `/api` URL before building.
- Change `ADMIN_PASSWORD` and re-run `npm run seed:admin` for production credentials — don't keep the example password.
