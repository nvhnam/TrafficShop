# TrafficShop

TrafficShop is an online grocery shop that shows traffic-light nutrition labels on its products and has an AI shop assistant. The interface is available in English and Vietnamese.

## Features

- **Traffic-light labels**: fat, saturates, sugars and salt in green, amber or red, based on the UK front-of-pack criteria.
- **Nutrition charts**: each product can also be viewed as a bar, pie or polar chart.
- **Product list**: search, categories and filters by label colour.
- **Prices**: shown on product cards, product pages and in the cart, for catalogue sources that have prices.
- **Shop assistant** on the product list, product and cart pages:
  - calculates a daily energy target from the shopper's profile
  - filters products by food group and label colour
  - answers product questions from the store's own data
  - checks the cart against the daily target
  - checks each reply against the store's data before showing it
- **Accounts**: email registration with verification, and Google sign-in.
- **Admin page**: manages products, nutrients, categories, users and records.

## Tech stack

| Area | Technology |
|------|------------|
| Client | React, React Router, MUI, Bootstrap, Chart.js |
| Server | Node.js 22, Express |
| Assistant | Vercel AI SDK, Google Gemini |
| Database | MySQL |
| Hosting | Vercel |

## Project structure

| Path | Contents |
|------|----------|
| `client/` | React app |
| `server/api/` | Express entry point |
| `server/assistant/` | Shop assistant: tools, label rules, targets and reply checks |
| `server/catalogue/` | Catalogue sources and adapters |
| `server/config/` | Label thresholds, catalogue sources and mail settings |
| `server/test/` | Server tests |
| `datafood/openfood.sql` | Database schema and Open Food Facts data |
| `scripts/check-thresholds.mjs` | Checks that the client and server use the same label thresholds |

## Catalogue sources

Set `CATALOGUE_SOURCE` to choose the source. The default is `openfood`.

- **`openfood`**: Open Food Facts products stored in MySQL. Most names are French, and there are no prices.
- **`tesco`**: Tesco UK groceries, read from `server/data/tesco_groceries_dataset.csv`. English names and GBP prices; read-only.

The Tesco data is a Kaggle dataset by Crawl Feeds (CC0). Some Tesco products use photos from [Open Food Facts](https://world.openfoodfacts.org), licensed under CC BY-SA.

## Getting started

You need Node.js 22 and MySQL. MySQL stores accounts and carts, so both catalogue sources need it.

### 1. Load the database

From the project root. The script creates a database named `openfood`.

```bash
mysql -u your_user -p < datafood/openfood.sql
```

### 2. Start the server

Create `server/.env`:

```ini
PORT=8080
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:8080
BACKEND_URL=http://localhost:8080

DB_HOST=localhost
DB_PORT=3306
DB_USER=your_user
DB_PASSWORD=your_password
DB_NAME=openfood

JWT_SECRET=a_long_random_string
SESSION_SECRET=another_long_random_string

CATALOGUE_SOURCE=openfood

# Shop assistant
GOOGLE_GENERATIVE_AI_API_KEY=

# Google sign-in (the server does not start without a client ID)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
USER_PROFILE_URL=https://www.googleapis.com/oauth2/v3/userinfo

# Gmail account that sends verification emails
USER_EMAIL=
APP_PASSWORD=
```

Optional settings: `GEMINI_MODELS` and `GEMINI_API_KEYS` (comma-separated fallbacks), and `TARGET_POLICY` (`activity` or `bmr`).

```bash
cd server
npm install
npm start
```

### 3. Start the client

Create `client/.env`:

```ini
REACT_APP_URL=http://localhost:8080
```

In a second terminal, from the project root:

```bash
cd client
npm install
npm start
```

## Tests

From the project root:

```bash
npm --prefix server test
```

```bash
node scripts/check-thresholds.mjs
```

## License

See [LICENSE](LICENSE).
