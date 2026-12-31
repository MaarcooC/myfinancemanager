# myFinanceManager

A self-hosted personal finance manager built with Next.js, TypeScript and SQLite. Track accounts, income, expenses and recurring payments, and see where your money goes. Your data is stored in a local database file.

## Screenshots

The data shown is fictional.

| Login | Overview |
| --- | --- |
| ![Login](docs/screenshots/login.png) | ![Overview](docs/screenshots/dashboard.png) |

| Transactions | Subscriptions |
| --- | --- |
| ![Transactions](docs/screenshots/transactions.png) | ![Subscriptions](docs/screenshots/subscriptions.png) |

![Settings](docs/screenshots/settings.png)

## Features

- **Accounts:** register and log in with email and password. Each user sees their own data.
- **Overview:** yearly income, expenses, difference and total balance, monthly cash flow chart, expenses by category or subcategory, account balances and recent transactions. Filter by year, account, category and tag.
- **Transactions:** add, edit and delete income and expenses, move money between accounts, assign categories and tags, search and filter.
- **Subscriptions:** daily, weekly, monthly or yearly rules, with estimated costs. Due payments are recorded when you open the app. Rules can be paused or deleted.
- **Settings:** manage categories and subcategories, accounts, tags, username and avatar, export to CSV and download a backup.

## Tech stack

Next.js (App Router, Server Actions), React, TypeScript, Tailwind CSS, SQLite via better-sqlite3, Drizzle ORM, Zod, bcryptjs, Recharts and lucide-react.

## Getting started

Requirements: Node.js 22 or later.

```bash
# 1. Install dependencies
npm install

# 2. Create the database
node -e "const D=require('better-sqlite3');new D('data/finance.db').exec(require('fs').readFileSync('data/schema.sql','utf8'))"

# 3. Start the development server
npm run dev
```

Open http://localhost:3000 and create an account at `/register`.

### Environment variables

Create a `.env.local` file:

```bash
SESSION_SECRET=replace-with-a-long-random-string
```

Generate a value with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Always set it outside local development. Without it, the app signs sessions with a public fallback key, so anyone who has the source code could forge a login.

### Production

```bash
npm run build
npm start
```

Session cookies are marked `secure` in production, so serve the app over HTTPS. The build downloads the Inter font from Google Fonts and needs an internet connection.

## How to use

1. In **Settings**, create your accounts with their initial balance, then your categories and tags.
2. In **Transactions**, record income and expenses.
3. In **Subscriptions**, add recurring payments. Payments that are due (including missed ones) are recorded when you open the app; the checkmark records one early. Resuming a paused rule skips the dates that fell during the pause. Monthly rules keep their day: 31 January, 28 February, 31 March.
4. In **Overview**, check your balances and spending.

## How it works

- Pages are React Server Components that read the database directly. Changes go through Server Actions in `lib/actions/`, with input validation.
- Amounts are stored as integer cents (expenses are negative) to avoid floating point errors. Dates use `YYYY-MM-DD`.
- An account balance is its initial balance plus the sum of its transactions.
- Passwords are hashed with bcrypt. Sessions are HMAC-signed, HTTP-only cookies that last 7 days.

## Project structure

```
app/          Routes: (auth) login and register, (dashboard) main pages
components/   UI components, grouped by feature
db/           Drizzle schema and database connection
lib/          Authentication, Server Actions, utilities
data/         schema.sql and the local database
```

## Backup

**Settings → Data** downloads a CSV of your transactions, or a backup: a SQLite database with your data only (not other users').

To restore a backup, stop the app, delete `data/finance.db-wal` and `data/finance.db-shm` if present, then copy the backup over `data/finance.db`. This replaces the whole database, including any other user's data.

To back up every user at once, stop the app and copy `data/finance.db` together with its `-wal` and `-shm` files.

While `npm run dev` is running, do not open `data/finance.db` with other tools: the development compiler can release SQLite's file locks, and later changes may be lost. For daily use prefer `npm run build` and `npm start`.

## Upgrading

A database from an earlier version is upgraded on start. A copy of it as it was is saved first as `data/finance-before-upgrade-*.db`.

## License

MIT, © 2026 Marco Colli.
