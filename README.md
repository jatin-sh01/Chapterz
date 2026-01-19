# Chapterz API 📚

> Chapterz — your next chapter, curated.

Node.js + Express backend offering JWT-based authentication and book management with Cloudinary uploads. Initial build started in Nov 2025; repo publishing and documentation were completed later.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Environment Variables](#environment-variables)
3. [Architecture](#architecture)
4. [API Overview](#api-overview)
5. [Scripts & Running](#scripts--running)
6. [Testing](#testing)
7. [Project Structure](#project-structure)
8. [Deployment](#deployment)
9. [Timeline](#timeline)
10. [Open Items](#open-items)

---gi

## Quick Start

**Prerequisites:** Node.js ≥ 18, npm ≥ 9, MongoDB connection string, Cloudinary account.

```bash
git clone https://github.com/jatin-sh01/chapterz-api.git
cd chapterz-api
npm install

# create .env manually using the keys below
npm run dev   # nodemon server.js
# npm start   # plain node server.js
```

The server entry is `server.js`. It connects to MongoDB via `connectDB()` then loads `src/app.js`, which registers routers and the global error handler.

---

## Environment Variables

Values are loaded inside [src/config/config.js](src/config/config.js#L1-L13).

| Key                     | Required | Notes                                                           |
| ----------------------- | -------- | --------------------------------------------------------------- |
| `PORT`                  | optional | Defaults to 3000                                                |
| `NODE_ENV`              | optional | Defaults to `development`                                       |
| `MONGO_URI`             | yes      | Used by mongoose in [src/config/db.js](src/config/db.js#L1-L16) |
| `JWT_SECRET`            | yes      | HMAC key for `jsonwebtoken`                                     |
| `CLOUDINARY_CLOUD_NAME` | yes      | Cloud name                                                      |
| `CLOUDINARY_API_KEY`    | yes      | API key                                                         |
| `CLOUDINARY_API_SECRET` | yes      | API secret                                                      |

No `.env.example` exists yet—copy these keys into your `.env` file manually.

---

## Architecture

Express mounts two routers: `/api/user` from [user/userRouter.js](user/userRouter.js#L1-L7) and `/api/books` from [src/book/bookRouter.js](src/book/bookRouter.js#L1-L63). Books rely on multer for uploads, Cloudinary for storage ([src/config/cloudinary.js](src/config/cloudinary.js#L1-L10)), and mongoose models. Authentication middleware verifies JWTs and injects `req.userId` before protected handlers run.

```mermaid
graph TD
		Client --> Server[server.js]
		Server --> App[src/app.js]
		App --> UserRouter[user/userRouter.js]
		App --> BookRouter[src/book/bookRouter.js]
		UserRouter --> UserController[user/userController.js]
		BookRouter --> BookController[src/book/bookController.js]
		UserController --> UserModel[user/userModel.js]
		BookController --> BookModel[src/book/bookModel.js]
		BookController --> Cloudinary[(Cloudinary storage)]
		UserModel --> MongoDB[(MongoDB)]
		BookModel --> MongoDB
```

```mermaid
flowchart LR
	Client((Client))
	Server[server.js]
	App[src/app.js]
	DBConn(connectDB())
	Mongo[(MongoDB)]
	UserRouter[userRouter]
	BookRouter[bookRouter]
	Auth[authenticate middleware]
	Multer[multer upload]
	UserCtrl[userController]
	BookCtrl[bookController]
	UserModel[userModel]
	BookModel[bookModel]
	Cloudinary[(Cloudinary)]
	Paginate[paginate utility]
	Err[globalErrorHandler]

	Server -- initialize --> DBConn
	DBConn -- connect --> Mongo
	Mongo -- ready --> Server
	Server -- mount --> App
	App -- attach --> UserRouter
	App -- attach --> BookRouter
	App -- register --> Err

	Client -- register/login --> UserRouter
	UserRouter -- dispatch --> UserCtrl
	UserCtrl -- hash/compare --> UserModel
	UserCtrl -- sign token --> Client

	Client -- POST/PATCH --> BookRouter
	BookRouter -- verify JWT --> Auth
	Auth -- ok --> BookRouter
	BookRouter -- handle files --> Multer
	Multer -- pass files --> BookCtrl
	BookCtrl -- upload media --> Cloudinary
	Cloudinary -- urls --> BookCtrl
	BookCtrl -- save/update --> BookModel
	BookCtrl -- response --> Client

	Client -- GET list --> BookRouter
	BookRouter -- route --> BookCtrl
	BookCtrl -- sanitize query --> Paginate
	Paginate -- query --> BookModel
	Paginate -- data --> BookCtrl
	BookCtrl -- list response --> Client

	UserCtrl -- next(err) --> Err
	BookCtrl -- next(err) --> Err
	Auth -- next(err) --> Err
	Multer -- next(err) --> Err
	Err -- JSON error --> Client
```

---

## Flows

### Server startup

1. `server.js` imports config, Express app, and `connectDB()`.
2. `connectDB()` attaches mongoose listeners and calls `mongoose.connect(config.databaseUrl)`.
3. On successful connection, `app.listen(PORT)` starts HTTP serving and routes become active.

```mermaid
sequenceDiagram
	participant Node as server.js
	participant DB as connectDB()
	participant App as Express app
	participant Routers as user/book routers

	Node->>DB: mongoose.connect(MONGO_URI)
	DB-->>Node: connected event
	Node->>App: app.listen(PORT)
	App->>Routers: mount /api/user & /api/books
	Routers-->>App: handlers ready
```

### Authentication (register/login)

1. Client sends `POST /api/user/register` or `/api/user/login`.
2. `userRouter` forwards to `createUser` or `loginUser`.
3. Controller validates payload, calls `userModel`, hashes or compares via bcrypt, signs JWT with `config.JWT_SECRET`, and returns `{ accessToken }`.

```mermaid
sequenceDiagram
	participant Client
	participant Router as userRouter
	participant Ctrl as createUser/loginUser
	participant DB as userModel
	participant JWT as jsonwebtoken

	Client->>Router: POST /api/user/register|login
	Router->>Ctrl: invoke handler
	Ctrl->>DB: find/create user
	DB-->>Ctrl: user doc
	Ctrl->>JWT: sign({ sub })
	JWT-->>Ctrl: token
	Ctrl-->>Client: { accessToken }
```

### Protected book create/update

1. Client calls `/api/books` (POST/PATCH) with `Authorization: Bearer <token>` and multipart body.
2. `authenticate` verifies JWT and injects `req.userId`.
3. Multer `handleUpload` validates files, then `bookController` uploads to Cloudinary, persists via `bookModel`, cleans temp files, and responds.

```mermaid
sequenceDiagram
	participant Client
	participant Router as bookRouter
	participant Auth as authenticate.js
	participant Upload as multer handleUpload
	participant Ctrl as bookController
	participant Cloud as Cloudinary
	participant DB as bookModel

	Client->>Router: POST/PATCH /api/books (Bearer + files)
	Router->>Auth: verify token
	Auth-->>Router: req.userId
	Router->>Upload: validate cover/file
	Upload-->>Router: req.files ready
	Router->>Ctrl: createBook/updateBook
	Ctrl->>Cloud: upload media
	Cloud-->>Ctrl: secure URLs
	Ctrl->>DB: create/update doc
	DB-->>Ctrl: saved book
	Ctrl-->>Client: 201/200 JSON
```

### Public book listing

1. Client calls `GET /api/books?page=&limit=&search=`.
2. `listBook` sanitizes query params, builds Mongo filter, and invokes `paginate()`.
3. Pagination helper runs `find` + `countDocuments`, returning `{ data, pagination }`.

```mermaid
sequenceDiagram
	participant Client
	participant Router as bookRouter
	participant Ctrl as listBook
	participant Util as paginate()
	participant DB as bookModel

	Client->>Router: GET /api/books?page=1
	Router->>Ctrl: listBook(req)
	Ctrl->>Util: paginate(model, query, opts)
	Util->>DB: find/query
	Util->>DB: countDocuments
	DB-->>Util: results + total
	Util-->>Ctrl: { data, pagination }
	Ctrl-->>Client: 200 JSON
```

### Error handling

Any middleware or controller can call `next(err)` (often a `createHttpError`). Express forwards the error to `globalErrorHandler` ([src/middlewares/globalErrorHandler.js](src/middlewares/globalErrorHandler.js#L1-L33)), which converts mongoose/JWT errors into consistent `{ success: false, status, message, details }` responses. Validation failures yield 400, duplicate keys 409, JWT issues 401, and unhandled problems 500. Responses include stack traces only when `NODE_ENV !== 'production'`.

```mermaid
sequenceDiagram
	participant Client
	participant Router as Express router
	participant Layer as Middleware/Controller
	participant Err as globalErrorHandler

	Client->>Router: HTTP request
	Router->>Layer: run auth/validation/controller
	Layer-->>Router: success? / next(err)
	Router->>Err: pass error
	Err-->>Client: JSON { success:false, status, message }
```

---

## API Overview

Base URL: `http://localhost:3000/api`

### Root

| Method | Path | Auth | Description                                       |
| ------ | ---- | ---- | ------------------------------------------------- |
| GET    | `/`  | none | Returns `{ message: "welcome to Chapterz API" }`. |

### Auth (`/api/user`)

| Method | Path        | Auth | Handler                                     |
| ------ | ----------- | ---- | ------------------------------------------- |
| POST   | `/register` | none | [createUser](user/userController.js#L1-L44) |
| POST   | `/login`    | none | [loginUser](user/userController.js#L45-L66) |

**Register example**

```bash
curl -X POST http://localhost:3000/api/user/register \
	-H "Content-Type: application/json" \
	-d '{"name":"Jane","email":"jane@example.com","password":"Secret123"}'
```

**Login example**

```bash
curl -X POST http://localhost:3000/api/user/login \
	-H "Content-Type: application/json" \
	-d '{"email":"jane@example.com","password":"Secret123"}'
```

Successful responses return `{ "accessToken": "<jwt>" }`.

### Books (`/api/books`)

| Method | Path       | Auth                                          | Notes                                                                                                              |
| ------ | ---------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| GET    | `/`        | optional (used to determine author filtering) | Supports `page`, `limit`, `search` query params ([listBook](src/book/bookController.js#L120-L145))                 |
| GET    | `/:bookId` | optional                                      | Returns `{ success, data }` ([getSingleBook](src/book/bookController.js#L147-L168))                                |
| POST   | `/`        | `Authorization: Bearer <token>`               | Multipart upload for `coverImage` + `file` ([createBook](src/book/bookController.js#L12-L82))                      |
| PATCH  | `/:bookId` | bearer                                        | Author-only updates for title/genre/description/files ([updateBook](src/book/bookController.js#L83-L119))          |
| DELETE | `/:bookId` | bearer                                        | Removes book and Cloudinary assets if requester owns the book ([deleteBook](src/book/bookController.js#L170-L195)) |

**List books**

```bash
curl -X GET "http://localhost:3000/api/books?page=1&limit=10&search=clean" \
	-H "Authorization: Bearer <token>"
```

**Create book**

```bash
curl -X POST http://localhost:3000/api/books \
	-H "Authorization: Bearer <token>" \
	-F "title=Clean Code" \
	-F "genre=Programming" \
	-F "coverImage=@cover.jpg" \
	-F "file=@draft.pdf"
```

**Pagination/search**: `page` defaults to 1, `limit` clamps to 1–100, `search` performs case-insensitive regex on `title` before querying.

---

## Scripts & Running

Scripts from [package.json](package.json#L1-L18):

| Command       | Description                                               |
| ------------- | --------------------------------------------------------- |
| `npm run dev` | `nodemon server.js` with hot reload                       |
| `npm start`   | `node server.js`                                          |
| `npm test`    | Placeholder (`echo "Error: no test specified" && exit 1`) |

---

## Testing

Automated tests are **Not present — suggested**. The `npm test` script exits immediately (see [package.json](package.json#L6-L11)). Add Jest + Supertest if regression coverage is required.

---

## Project Structure

```
chapterz-api/
├─ server.js               # Entry point
├─ src/
│  ├─ app.js               # Express app & routes
│  ├─ config/              # dotenv, db connector, Cloudinary
│  ├─ middlewares/         # authenticate.js, globalErrorHandler.js
│  ├─ utils/utils.js       # paginate helper
│  └─ book/                # bookRouter, controller, mongoose model
├─ user/                   # userRouter, controller, model
├─ public/data/uploads/    # Multer temp storage (gitignored)
├─ package.json / lock
├─ .env (local only)
└─ readme (this file)
```

The file `src/book/test` contains an experimental upload handler that is not imported anywhere.

---

## Deployment

**Not present — suggested.** There is no Dockerfile, docker-compose configuration, or CI pipeline. Deployment currently relies on running `npm start` with the correct environment variables set.

---

## Timeline

- **Nov 2025:** Core Express/Mongo functionality created locally.
- **Jan 2026:** Repository initialized, environment handling stabilized, README added.

---

## Open Items

- Provide `.env.example` for easier onboarding.
- Add automated tests and update the `npm test` script.
- Publish API documentation (Swagger/OpenAPI or Postman collection).
- Supply deployment assets (Dockerfile or CI workflow).
- Clarify whether `src/book/test` should be removed or wired into the router.

---

For questions or issues, please open a GitHub issue in this repository.
