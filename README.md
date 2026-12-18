# Zing Kitchen

## Product overview

Zing is an original Swish-inspired food delivery website for a college startup assignment. Customers create an account, browse dishes, find meals by craving and budget, and track demo orders addressed anywhere in India. The kitchen team signs in to process orders, change prices, and mark dishes sold out.

## Problem statement

GlobalData identifies busy schedules, travel time, and convenience as factors that encourage people in India to order food online. Swish describes freshness and speed as problems it set out to address with neighbourhood kitchens. [1](https://www.globaldata.com/media/consumer/q-commerce-set-shake-indian-food-delivery-market-says-globaldata/) [2](https://justswish.in/)

People looking for a quick meal often have a specific need. They might want a vegetarian lunch under ₹150, a high-protein meal, or a snack they can order during a short break. A long menu takes time to browse, especially when customers have to check each dish for price, ingredients, and availability. After checkout, they also need to know whether the kitchen has received the order, started preparing it, or sent it out for delivery.

Kitchen staff need a reliable way to manage the same order from their side. They need the customer's delivery address, a queue of incoming orders, and a way to update prices or mark a dish sold out. When the storefront and kitchen queue use the same data, customers can see availability before checkout and follow the order as staff update it.

Zing Kitchen brings that workflow into one website. Customers can describe what they want in English or Hinglish, get suggestions from the available menu, and place a demo order with an Indian postal address and an optional map pin. Kitchen staff can manage the menu and move each order from preparation through delivery. Customers see those updates in their account. The project simulates fulfilment and payments, and the map shows the customer's selected drop-off point.

## Startup inspiration and funding

### Why I chose Swish

For my college startup assignment, I wanted to study a recently funded Indian startup whose core product I could demonstrate end to end. Swish raised **US$24 million on 10 September 2026** in a round led by Bertelsmann India Investments. [3](https://www.biifund.com/portfolio-details.php?alias=Swish) [4](https://www.livemint.com/companies/start-ups/swish-raises-24-million-to-expand-quick-food-delivery-network-11788961808550.html)

Swish's neighbourhood-kitchen model connects order placement, food preparation, and last-mile delivery. That gave me a workflow I could demonstrate from both sides. In a presentation, I can place an order as a customer, advance it from the kitchen dashboard, and show the updated status in the customer's account. [2](https://justswish.in/)

I also wanted the AI feature to help with a real decision. Asking for “something spicy and vegetarian under ₹150” gives the meal finder a budget and a dietary preference it can use to narrow down the live menu.

## Open-source repository and license

The Zing Kitchen source is available on GitHub. A project-wide license is pending. [Zing Kitchen source repository](https://github.com/anujsonkar1526-coder/Web_Assign_8) The map integrates **Leaflet**, an open-source dependency under the **BSD 2-Clause license**. [Leaflet GitHub repository](https://github.com/Leaflet/Leaflet) · [Leaflet 1.9.4 license](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE)

## Features and screenshots

### Customer storefront

- Create an account or sign in, browse by category, search dishes, and filter for vegetarian options.
- Ask the meal finder for recommendations by craving, budget, dietary preference, and preparation time.
- Enter an Indian city, state or union territory, and postal PIN code. Use the map to mark a drop-off point. When the kitchen enables a delivery radius, a pin inside that radius is required.
- Apply a coupon, review the delivery fee, packing fee, and discount, and place a demo order. Follow kitchen updates from preparation through delivery in **My orders**.

![Zing Kitchen storefront with menu categories and AI meal finder](docs/screenshots/storefront.jpg)

![Customer checkout with an applied coupon and an itemized bill](docs/screenshots/checkout.jpg)

### Kitchen dashboard

- In **Menu**, choose **Create dish** to publish a dish with a name, description, category, dietary type, price, and prep time. You can choose an existing menu photo or use the placeholder. New dishes are available immediately, and the menu editor can change their price or mark them sold out.
- In **Delivery area**, pin the kitchen, enter a radius in kilometres, enable the restriction, and save. The customer location map shows the boundary. When enabled, checkout requires a delivery pin within that straight-line distance of the kitchen. With the restriction off, the demo accepts addresses across India.
- In **Charges & coupons**, set the delivery fee, packing fee, and free-delivery threshold. The defaults are ₹19 delivery, ₹10 packing, and free delivery from a ₹299 food subtotal. The food subtotal is measured before any coupon discount or packing fee.
- Create fixed-amount or percentage coupons with a minimum food subtotal, and activate or deactivate them from the same tab. The starter codes are **FRESH10** for 10% off from ₹199 and **ZING30** for ₹30 off from ₹299. Customers can view active offers and apply one coupon per order in their bag. The bill displays delivery, packing, and the coupon discount separately.

![Kitchen dashboard with delivery fee, packing fee, free-delivery threshold, and coupon controls](docs/screenshots/kitchen-dashboard.jpg)

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, JavaScript, and CSS |
| Backend | Node.js HTTP server with a JSON API |
| Database | PostgreSQL on Render via `pg`. PGlite for local development. |
| Maps | Leaflet with OpenStreetMap tiles |
| Meal finder | Multinomial naïve Bayes and catalogue filters implemented in JavaScript |
| Hosting configuration | Vercel for the frontend and Render for the backend and database |

## AI implementation details

The meal finder runs in the backend. A small multinomial naïve Bayes classifier learns word frequencies from labelled English and Hinglish example queries across ten craving groups, such as spicy, sweet, high-protein, and light. The training examples ship with the app. [Meal finder source](backend/finder.js)

1. The storefront sends the user's text to `POST /api/recommend`. The backend normalizes synonyms and extracts supported limits for budget, diet, and preparation time.
2. The classifier estimates the likely craving. The ranker combines that prediction with direct matches against dish names and tags.
3. The backend uses current prices and stock status, applies the constraints, and returns up to six matching dish IDs. The storefront displays those dishes and the detected criteria.

For example, **“kuch spicy veg ₹150 ke andar”** combines a spicy preference with a vegetarian filter and a ₹150 item budget. The price limit is applied per dish before checkout fees. The model runs locally without a paid API key and searches the current menu. Unfamiliar phrasing can produce fewer matches.

## Installation instructions

Install Node.js 22 or later. In separate terminals, run the following from the project root.

```sh
cd backend
npm ci
npm start
```

```sh
cd frontend
npm ci
npm run dev
```

Open [the storefront](http://localhost:5173/) or [the kitchen dashboard](http://localhost:5173/admin). Local credentials are `admin@zing.local` and `zing-kitchen-demo`. The backend stores local data in `backend/.data/` using PGlite. The frontend proxies API requests to port 4000 during development.

Create a customer account at [Customer sign-in](http://localhost:5173/login). Account orders are accessible after signing in from another browser. Previous guest orders are still accessible from the original browser using the guest orders link on the sign-in page.

OpenStreetMap's public tile servers are suitable for a low-traffic demo subject to their usage policy. [OpenStreetMap Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)

## Deploy to Render and Vercel

1. Push this folder to a Git repository you can connect to both services. In [Vercel](https://vercel.com/new), import it, select the Vite preset, set the root directory to `frontend`, and deploy. Save the initial Vercel production origin so you can configure Render.
2. In [Render](https://dashboard.render.com/), create a Blueprint from the repository. The root `render.yaml` creates a Node web service and private Postgres database. Supply `FRONTEND_ORIGIN` as the exact Vercel production origin, without a trailing slash, and set your own `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Choose a unique password of at least 12 characters. The Blueprint configures `DATABASE_URL` and generates `SESSION_SECRET`. Verify that the Render URL returns `{"status":"ok"}` at `/api/health`.
3. In Vercel, add `VITE_API_URL` to the Production environment with the Render web service origin, for example `https://your-service.onrender.com`. Redeploy the frontend so Vite includes the new API URL. If you use a custom domain, update Render's allowed origin to match. Multiple allowed origins can be comma-separated.
4. Open the deployed storefront and `/admin` in separate tabs. Create a customer account at `/login` and place a demo order and advance it through the kitchen queue. The tracking view refreshes automatically.

The Blueprint selects the free tier for a short-lived class demo. Free Render Postgres expires 30 days after creation. Select a persistent paid database plan before creating the Blueprint if the data needs to outlast the demo. [Render free tier limits](https://render.com/docs/free)

Platform setup references. [Render Blueprint configuration](https://render.com/docs/blueprint-spec) · [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

## Live deployment

A public production URL is pending. With both local services running, the [customer storefront](http://localhost:5173/), [kitchen dashboard](http://localhost:5173/admin), and [API health check](http://localhost:4000/api/health) are available on your machine. The Vercel and Render setup is documented above.

## Future scope

- Connect a payment provider and support payment confirmation and refunds.
- Manage multiple kitchens with separate menus, hours, and delivery zones.
- Add driver dispatch, route-based arrival estimates, and delivery notifications.
- Evaluate the meal finder on a larger set of English and Hinglish requests, including dietary and budget edge cases.

## Visual assets

The hero is an original generated image. The menu uses illustrative Unsplash photography carried forward from the Zing prototype. The local DM Sans font license is included in the frontend.

## References

1. GlobalData. *Q-commerce set to shake up Indian food delivery market*. [Industry analysis](https://www.globaldata.com/media/consumer/q-commerce-set-shake-indian-food-delivery-market-says-globaldata/)
2. Swish. *Official website and neighbourhood-kitchen model*. [Company website](https://justswish.in/)
3. Bertelsmann India Investments. *Swish portfolio profile and 10 September 2026 funding announcement*. [Investor announcement](https://www.biifund.com/portfolio-details.php?alias=Swish)
4. Rwit Ghosh, *Mint*. *Swish raises $24 million to expand quick food delivery network*. 10 September 2026. [Independent coverage](https://www.livemint.com/companies/start-ups/swish-raises-24-million-to-expand-quick-food-delivery-network-11788961808550.html)
