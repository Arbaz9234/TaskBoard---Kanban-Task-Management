PRAGMA foreign_keys = ON;

create table if not exists users (
    id integer primary key autoincrement,
    name text not null ,
    email text not null unique collate nocase,
    password_hash text not null,
    created_at text not null default current_timestamp,
    is_deleted integer not null default 0
        check (is_deleted IN (0, 1)),
    deleted_at text
);

create table if not exists boards (
    id integer primary key autoincrement,
    name text not null,
    description text not null DEFAULT '',
    owner_id integer not null references users(id) on delete cascade,
    created_at text not null default current_timestamp
);

create table if not exists board_members (
    id integer primary key autoincrement,
    board_id integer not null references boards(id) on delete cascade,
    user_id integer not null references users(id) on delete cascade,
    role text not null CHECK (role IN ('owner', 'member')) DEFAULT 'member',
    created_at text not null default current_timestamp,
    unique(board_id, user_id)
);

create table if not exists columns (
    id integer primary key autoincrement,
    board_id integer not null references boards(id) on delete cascade,
    name text not null,
    position integer not null,
    UNIQUE (board_id, id),
    created_at text not null default current_timestamp
);

create table if not exists tasks (
    id integer primary key autoincrement,
    board_id integer not null references boards(id) on delete cascade,
    column_id integer not null ,
    title text not null,
    description text not null DEFAULT '',
    priority text not null DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
    due_date text,
    assignee_id integer references users(id) on delete set null,
    createdby_id integer not null references users(id) on delete cascade,
    position integer not null,
    created_at text not null default current_timestamp,
    updated_at text not null default current_timestamp,

    FOREIGN KEY (BOARD_ID, COLUMN_ID)
    REFERENCES COLUMNS(BOARD_ID, ID)
    ON DELETE CASCADE
);

create table if not exists comments (
    id integer primary key autoincrement,
    task_id integer not null references tasks(id) on delete cascade,
    user_id integer not null references users(id) on delete cascade,
    content text not null,
    created_at text not null default current_timestamp
);

create table if not exists activity_log (
    id integer primary key autoincrement,
    task_id integer not null references tasks(id) on delete cascade,
    user_id integer references users(id) on delete set null,
    action text not null,
    created_at text not null default current_timestamp
);

CREATE INDEX IF NOT EXISTS idx_board_members_user ON board_members(user_id);
CREATE INDEX IF NOT EXISTS idx_columns_board_position ON columns(board_id, position);
CREATE INDEX IF NOT EXISTS idx_tasks_board_column_position ON tasks(board_id, column_id, position);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_comments_task ON comments(task_id, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_task ON activity_log(task_id, created_at);