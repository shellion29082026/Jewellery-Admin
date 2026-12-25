# Admin panel

React and Vite. Needs Node 22.18 or later.

    npm install
    npm run dev                       # http://localhost:5173, on sample data

With the API running (separate zip, `api`):

    cp .env.example .env.local        # VITE_API_URL=http://localhost:4000
    npm run dev

| Sign in as | Role |
|---|---|
| aditi@example.com | Super admin |
| nitin@example.com | Finance |
| sana@example.com | Support |
| kiran@example.com | Catalogue |

The API's `npm run seed` prints the password. On sample data any email works, with no password.

`npm run build` makes the files to host, in `dist`. Set the API's `CORS_ORIGINS` to the address you host it at.

- `src/api.ts` sends requests, and `src/load.ts` says what each page needs. Lists stop at 1,000 rows and say so.
- `src/brand.ts` has the name shown on the sign-in page and above the menu.
- `src/rules.ts` has the money rules. The API has the same file, so change both together.
