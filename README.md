# Flowboard frontend

A React + Vite + JavaScript project-management UI for the Django REST backend.

## 1. Requirements
- Node.js 18+ (Node 20+ recommended)
- Your Django backend running at `http://127.0.0.1:8000`
- Django CORS configured to allow `http://localhost:5173`

## 2. Run locally
```bash
npm install
cp .env.example .env
npm run dev
```
On Windows PowerShell, if `cp` is unavailable:
```powershell
Copy-Item .env.example .env
```
Open `http://localhost:5173`.

## 3. API configuration
Set `VITE_API_BASE_URL` in `.env`:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

The app expects these endpoints from the backend built in the tutorial:
- `POST /auth/register/`
- `POST /auth/login/`
- `POST /auth/token/refresh/`
- `POST /auth/logout/`
- `GET, POST /boards/`
- `GET, PATCH, DELETE /boards/:boardId/`
- `GET, POST /boards/:boardId/lists/`
- `GET, PATCH, DELETE /boards/:boardId/lists/:listId/`
- `POST /boards/:boardId/lists/:listId/reorder/`
- `GET, POST /boards/:boardId/lists/:listId/cards/`
- `GET, PATCH, DELETE /boards/:boardId/cards/:cardId/`
- `POST /boards/:boardId/cards/:cardId/reorder/`
- `GET, POST /boards/:boardId/members/`
- `PATCH, DELETE /boards/:boardId/members/:membershipId/`

## 4. Backend notes / integration details
1. The login endpoint must return `access`, `refresh`, and `user: { id, username, email }` (as implemented in the tutorial).
2. The board list serializer currently returns `owner` as a username string.
3. The membership list endpoint is owner-only in the current backend. The UI therefore defaults non-owners to `MEMBER`. If you add `current_user_role` to the board response, the UI will use it to show viewer-only mode accurately. Backend permissions still enforce access even if UI controls are visible.
4. The reorder endpoints should return the moved object and accept the JSON shapes described above.
5. The current move endpoint (`/cards/:id/move/`) is not used; the frontend uses the reorder endpoint for both same-list and cross-list moves.

## 5. Build for production
```bash
npm run build
npm run preview
```

## Troubleshooting
- `Network Error`: make sure Django is running and `VITE_API_BASE_URL` is correct.
- CORS error: add `http://localhost:5173` to Django `CORS_ALLOWED_ORIGINS`.
- `401`: sign in again; the app attempts to refresh expired access tokens automatically.
- `404` on list/card endpoints: verify the nested URL patterns match the paths above.
- A board with no lists will show an empty board; use **Add list** to create columns.
