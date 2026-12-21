# TaskBoard — Kanban Task Management System

TaskBoard is a full-stack Kanban task management application designed to help users efficiently organize, track, and collaborate on tasks. It features JWT-based user authentication, board creation and management, customizable columns, team member invitations, and drag-and-drop task organization. Users can collaborate through task comments and easily find relevant tasks using search and filtering functionalities

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS v4, Native HTML5 Drag & Drop API
- **Backend:** Node.js, Express, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Database:** SQLite using `better-sqlite3`
- **Database configuration:** Foreign key enforcement and WAL mode

## Project Structure

```text
TaskBoard/
├── public/
├── server/
│   ├── app.js
│   ├── auth.js
│   ├── db.js
│   ├── schema.sql
│   ├── seed.js
│   └── seed.sql
├── src/
│   ├── assets/
│   │   ├── icons/
│   │   └── assets.js
│   ├── components/
│   │   ├── AuthView.jsx
│   │   ├── Avatar.jsx
│   │   ├── BoardView.jsx
│   │   ├── Column.jsx
│   │   ├── ConfirmModal.jsx
│   │   ├── CreateTaskModal.jsx
│   │   ├── DashboardView.jsx
│   │   ├── MembersModal.jsx
│   │   ├── Navbar.jsx
│   │   ├── TaskCard.jsx
│   │   └── TaskModal.jsx
│   ├── lib/
│   │   ├── api.js
│   │   └── utils.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .env.example
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

## Setup and Running Locally

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd TaskBoard
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Configure the following variables in `.env`:

```env
PORT=5000
JWT_SECRET=your-secure-secret
CLIENT_ORIGIN=http://localhost:5173
```

Use a strong, private JWT secret in production.

**Generate a secure JWT secret:**\
Run the following command in your terminal:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the generated secret and replace `your-secure-secret` in your `.env` file.

### 4. Initialize the database

```bash
npm run seed
```

Follow the terminal prompt to confirm the database reset and seed operation.

**Warning:** The seed operation resets the existing database. Back up important data before confirming.

### 5. Start the application

```bash
npm run dev
```

The application runs at:

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

Vite proxies `/api` requests to the Express backend during development.

## Initial Owner Account

After running the seed script, the initial owner account is:

| Name        | Email               | Password         |
| ----------- | ------------------- | ---------------- |
| Arbaz Tahir | `arbaz@example.com` | `ArbazTahir1234` |

Change the seeded credentials before deploying the application publicly.

## Database Design

The application uses a relational SQLite database with foreign key constraints.

### Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ boards : owns
    users ||--o{ board_members : joins
    boards ||--o{ board_members : has
    boards ||--o{ columns : contains
    boards ||--o{ tasks : scopes
    columns ||--o{ tasks : contains
    users ||--o{ tasks : assigned_to
    users ||--o{ tasks : creates
    tasks ||--o{ comments : has
    users ||--o{ comments : writes
    tasks ||--o{ activity_log : records
    users ||--o{ activity_log : performs
```

### Database Tables

- **users:** Stores user accounts, password hashes, account creation timestamps and soft-deletion status.
- **boards:** Stores board names, descriptions and owner references.
- **board_members:** Stores board membership, roles and membership timestamps.
- **columns:** Stores board columns and their ordering positions.
- **tasks:** Stores task details, priorities, due dates, assignments and ordering positions.
- **comments:** Stores comments associated with tasks and their authors.
- **activity_log:** Stores task activity records.

### Important Database Constraints

**Soft deletion**

The `users` table includes:

- `is_deleted` — indicates whether an account is deleted.
- `deleted_at` — records the deletion timestamp.

Deleted accounts are excluded from the relevant authentication and user-selection operations.

**Composite foreign key integrity**

The `columns` table defines:

```sql
UNIQUE(board_id, id)
```

The `tasks` table uses:

```sql
FOREIGN KEY (board_id, column_id)
REFERENCES columns(board_id, id)
ON DELETE CASCADE
```

This ensures that a task's column belongs to the same board as the task.

**Cascade deletion**

Deleting a board cascades to its dependent records. Deleting a column also cascades to its tasks, comments and activity records.

**Indexes**

Indexes improve query performance for board membership, column ordering, task ordering, assignee lookup, comments and activity history.

## Task and Column Ordering

TaskBoard uses integer positions to maintain the ordering of tasks and columns.

### Task movement

The endpoint:

```http
PATCH /api/tasks/:id/move
```

Accepts:

```json
{
  "columnId": 2,
  "position": 0
}
```

The target position is zero-based in the API request. The backend updates the affected task positions transactionally.

The frontend uses native HTML5 Drag & Drop and optimistic UI updates:

1. The task moves immediately in the interface.
2. The frontend sends the movement request.
3. The backend persists the new position.
4. If the request fails, the frontend restores the previous state.

### Column movement

Columns can be reordered using the interface's drag handle or left/right arrow controls.

The frontend sends the updated position to:

```http
PATCH /api/columns/:id/move
```

## REST API Summary

Protected endpoints require:

```http
Authorization: Bearer <token>
```

### Authentication

| Method | Endpoint                 | Description                    | Access    |
| ------ | ------------------------ | ------------------------------ | --------- |
| GET    | `/api/health`            | API health check               | Public    |
| POST   | `/api/auth/register`     | Register a new user            | Public    |
| POST   | `/api/auth/login`        | Authenticate and receive JWT   | Public    |
| GET    | `/api/auth/me`           | Get authenticated user profile | Logged in |
| GET    | `/api/auth/recent-users` | Retrieve recent active users   | Public    |

### Boards and Members

| Method | Endpoint                          | Description                                | Access    |
| ------ | --------------------------------- | ------------------------------------------ | --------- |
| GET    | `/api/boards`                     | List boards owned or joined by the user    | Logged in |
| POST   | `/api/boards`                     | Create a board with default columns        | Logged in |
| GET    | `/api/boards/:id`                 | Retrieve board, members, columns and tasks | Member    |
| PUT    | `/api/boards/:id`                 | Update board details                       | Owner     |
| DELETE | `/api/boards/:id`                 | Delete board                               | Owner     |
| POST   | `/api/boards/:id/members`         | Add member by email                        | Owner     |
| DELETE | `/api/boards/:id/members/:userId` | Remove board member                        | Owner     |
| DELETE | `/api/boards/:id/members/me`      | Leave board                                | Member    |

### Columns

| Method | Endpoint                  | Description                             | Access |
| ------ | ------------------------- | --------------------------------------- | ------ |
| POST   | `/api/boards/:id/columns` | Create column                           | Member |
| PUT    | `/api/columns/:id`        | Rename column                           | Member |
| PATCH  | `/api/columns/:id/move`   | Reorder column                          | Member |
| DELETE | `/api/columns/:id`        | Delete column and its dependent records | Owner  |

### Tasks and Comments

| Method | Endpoint                  | Description                          | Access         |
| ------ | ------------------------- | ------------------------------------ | -------------- |
| POST   | `/api/columns/:id/tasks`  | Create task                          | Member         |
| GET    | `/api/tasks/:id`          | Retrieve task, comments and activity | Member         |
| PUT    | `/api/tasks/:id`          | Update task                          | Member         |
| PATCH  | `/api/tasks/:id/move`     | Move task across or within columns   | Member         |
| DELETE | `/api/tasks/:id`          | Delete task                          | Member         |
| GET    | `/api/boards/:id/tasks`   | Search and filter board tasks        | Member         |
| POST   | `/api/tasks/:id/comments` | Add comment                          | Member         |
| DELETE | `/api/comments/:id`       | Delete own comment                   | Comment author |

The task search endpoint supports these query parameters:

- `search`
- `priority`
- `assigneeId`
- `columnId`

## Screenshots

**Login Page**
![Login Screen](docs/screenshots/login.png)

**Dashboard**
![Dashboard](docs/screenshots/dashboard.png)

**Kanban Board**
![Kanban Board](docs/screenshots/board.png)

**Task Details Modal**
![Task Modal](docs/screenshots/task_modal_1.png)

**Task Additional View**
![Task Modal](docs/screenshots/task_modal_2.png)

**Board Members Modal**
![Board Member Modal](docs/screenshots/board_member_modal.png)

## API Testing

TaskBoard includes a Postman collection to test the REST API independently of the frontend. It covers authentication, account management, boards, board members, columns, tasks, comments, and task filtering.

### 1. Import the Collection

1. Open [Postman](https://www.postman.com/).
2. Click **Import**.
3. Select `TaskBoard.postman_collection.json` from the project root.
4. The **TaskBoard API** collection will appear in your workspace.

### 2. Start the Backend

From the project root, start the application:

```bash
npm run dev
```

The API runs at:

```text
http://localhost:5000
```

Make sure your `.env` file is configured correctly, particularly `PORT` and `JWT_SECRET`.

### 3. Configure Collection Variables

Open the collection's **Variables** tab and configure:

| Variable      | Description                                               |
| ------------- | --------------------------------------------------------- |
| `baseUrl`     | API base URL (default: `http://localhost:5000`)           |
| `email`       | Email for the test account                                |
| `password`    | Password for the test account                             |
| `memberEmail` | Email of another registered user for member-related tests |

Other variables, such as `token`, `userId`, `boardId`, `columnId`, `taskId`, and `commentId`, are populated automatically by request test scripts.

### 4. Run the Requests

For the initial setup:

1. Run **Health Check** to verify that the API is running.
2. Run **Register** to create a test account, or **Login** if the account already exists.
3. The JWT token is automatically saved and used for subsequent authenticated requests.
4. Follow the folders in sequence: **Boards and Members → Columns → Tasks → Comments**.

The collection also includes requests for searching and filtering tasks by search text, priority, assignee, and column.

### 5. Testing Notes

- Use a second registered account to test adding and removing board members.
- Board ownership restrictions are enforced by the API.
- Only the author of a comment can delete it.
- Column deletion also deletes its associated tasks, comments, and activity history.
- Task and column movement use zero-based `position` values.
- Account deletion is a soft-delete operation and is blocked while the account owns boards.

**Note:** Some requests modify or permanently delete application data. Use test accounts and test boards when experimenting with destructive operations.

## License

This project is licensed under the MIT License.
See the [LICENSE](LICENSE) file for details.
