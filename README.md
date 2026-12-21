# MERN Blog (Express + MongoDB + React, on Vercel)

## Run locally (Node 20.6+)
    npm install
    cp .env.example .env     # fill in values
    npm run dev              # site and API, open http://localhost:5173

## Deploy
1. MongoDB Atlas: create a free cluster and a database user. Under Network Access allow 0.0.0.0/0 (Vercel IPs vary).
2. Push this folder to GitHub.
3. Vercel: Add New Project, import the repo (framework preset: Vite).
4. Add the variables from .env.example, then Deploy.
5. Open /admin and log in with ADMIN_EMAIL / ADMIN_PASSWORD.

The admin is created on first request. Changing ADMIN_PASSWORD later does not update it; delete the document in `admins` first.

## API
| Method | Route | Access |
|---|---|---|
| GET | /api/health | public |
| POST | /api/auth/login | public |
| GET | /api/blogs?page=1 | public |
| GET | /api/blogs/:id | public |
| POST | /api/blogs/:id/like | public (header X-Visitor-Id) |
| POST | /api/blogs/:id/comments | public {name, text} |
| POST | /api/blogs/:id/share | public |
| POST | /api/blogs | admin |
| PUT, DELETE | /api/blogs/:id | admin |
| DELETE | /api/blogs/:id/comments/:commentId | admin |

Admin routes need `Authorization: Bearer <token>`.

## Limits
Likes are per browser. No rate limiting on login or comments; add it before real public use.

Admin login is OFF unless REQUIRE_LOGIN=true is set.
