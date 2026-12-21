import db from "../db.js";
import { serializeTask } from "../utils/serializers.js";
import { trimmedVal } from "../utils/validators.js";

const priorities = ["Low", "Medium", "High"];

//Validate task priority
function normalizePriority(value) {
  if (value === undefined || value === null || value === "") {
    return "Medium";
  }
  const priority = trimmedVal(value);
  return priorities.includes(priority) ? priority : null;
}

// Validate due date (YYYY-MM-DD format)
function normalizeDate(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const date = value.trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return undefined;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return undefined;
  }

  return date;
}

// Get column by ID
function getColumn(columnId) {
  return db
    .prepare(
      `
        SELECT id , board_id, name, position
        FROM columns
        WHERE id = ?
        `,
    )
    .get(columnId);
}
// Get task details and column info
function getTask(taskId) {
  return db
    .prepare(
      `
      SELECT
        t.*,
        assignee.name AS assignee_name,
        CASE
          WHEN creator.is_deleted = 1 THEN 'Deleted user'
          ELSE creator.name
        END AS creator_name,
        column_ref.name AS column_name
      FROM tasks t
      LEFT JOIN users assignee
        ON assignee.id = t.assignee_id
        AND assignee.is_deleted = 0
      JOIN users creator
        ON creator.id = t.created_by
      JOIN columns column_ref
        ON column_ref.id = t.column_id
      WHERE t.id = ?
      `,
    )
    .get(taskId);
}

//Record task activity
function logActivity(taskId, userId, action) {
  db.prepare(
    `
        INSERT INTO activity_log(task_id, user_id, action)
        VALUES (?, ?, ?)
        `,
  ).run(taskId, userId, action);
}

// Validate if assignee is an active member
function validateAssignee(boardId, assigneeId) {
  if (assigneeId === undefined || assigneeId === null || assigneeId === "") {
    return null;
  }

  const id = Number(assigneeId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return undefined;
  }

  const member = db
    .prepare(
      `
        SELECT bm.user_id
        FROM board_members bm
        JOIN users u 
            ON u.id = bm.user_id
        WHERE bm.board_id = ?
            AND bm.user_id = ?
            AND u.is_deleted = 0
        `,
    )
    .get(boardId, id);

  return member ? id : undefined;
}

// Create a task inside column
export function createTask(req, res) {
  const columnId = Number(req.params.id);

  //Validate column
  if (!Number.isSafeInteger(columnId) || columnId <= 0) {
    return res.status(400).json({
      message: "A valid column ID is required",
    });
  }

  //Find column

  const column = getColumn(columnId);

  if (!column) {
    return res.status(404).json({
      message: "Column not found",
    });
  }

  // Check board membership
  const membership = db
    .prepare(
      `
    SELECT role
    FROM board_members
    WHERE board_id = ? AND user_id = ?
    `,
    )
    .get(column.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this board.",
    });
  }

  //Validate task details
  const title = trimmedVal(req.body?.title);
  const description = trimmedVal(req.body?.description);
  const priority = normalizePriority(req.body?.priority);
  const dueDate = normalizeDate(req.body?.dueDate);
  const assigneeId = validateAssignee(column.board_id, req.body?.assigneeId);

  const validations = [
    {
      condition: !title,
      message: "Task title is required.",
    },
    {
      condition: !["Low", "Medium", "High"].includes(priority),
      message: "Priority must be Low, Medium, or High.",
    },
    {
      condition: dueDate === undefined,
      message: "Please enter a valid due date in YYYY-MM-DD format.",
    },
    {
      condition: assigneeId === undefined,
      message: "Assignee must be an active member of this board.",
    },
  ];

  const error = validations.find(({ condition }) => condition);

  if (error) {
    return res.status(400).json({
      message: error.message,
    });
  }

  try {
    const createTaskTransaction = db.transaction(() => {
      //Calculate next task position
      const position = db
        .prepare(
          `
            SELECT COALESCE(MAX(position), 0) + 1 AS position
            FROM tasks
            WHERE column_id = ?
            `,
        )
        .get(columnId).position;

      // Insert the task
      const result = db
        .prepare(
          `
            INSERT INTO tasks (
                board_id,
                column_id,
                title,
                description,
                priority,
                due_date,
                assignee_id,
                created_by,
                position
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
        )
        .run(
          column.board_id,
          columnId,
          title,
          description,
          priority,
          dueDate,
          assigneeId,
          req.user.id,
          position,
        );

      const taskId = Number(result.lastInsertRowid);

      // Log activity
      logActivity(taskId, req.user.id, `Created task in ${column.name}`);
      return taskId;
    });

    const taskId = createTaskTransaction();
    const task = getTask(taskId);

    return res.status(201).json({
      task: serializeTask(task),
    });
  } catch (error) {
    console.error("Task creation failed:", error);

    return res.status(500).json({
      message: "Unable to create the task. Please try again.",
    });
  }
}

// Get task details, comments, and activity logs
export function getTaskById(req, res) {
  const taskId = Number(req.params.id);

  // Validate task ID
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "A valid task ID is required.",
    });
  }

  // Get task
  const task = getTask(taskId);

  if (!task) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  // Verify board membership
  const membership = db
    .prepare(
      `
      SELECT role
      FROM board_members
      WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(task.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this task.",
    });
  }

  // Get task comments
  const comments = db
    .prepare(
      `
      SELECT
        c.id,
        c.task_id,
        c.user_id,
        CASE
          WHEN u.is_deleted = 1 THEN 'Deleted user'
          ELSE u.name
        END AS user_name,
        c.content,
        c.created_at
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.task_id = ?
      ORDER BY c.created_at ASC, c.id ASC
      `,
    )
    .all(taskId);

  // Get task activity history
  const activity = db
    .prepare(
      `
      SELECT
        a.id,
        a.task_id,
        a.user_id,
        CASE
          WHEN u.id IS NULL OR u.is_deleted = 1 THEN 'Deleted user'
          ELSE u.name
        END AS user_name,
        a.action,
        a.created_at
      FROM activity_log a
      LEFT JOIN users u ON u.id = a.user_id
      WHERE a.task_id = ?
      ORDER BY a.created_at ASC, a.id ASC
      `,
    )
    .all(taskId);

  return res.status(200).json({
    task: serializeTask(task),

    comments: comments.map((comment) => ({
      id: comment.id,
      taskId: comment.task_id,
      userId: comment.user_id,
      userName: comment.user_name,
      content: comment.content,
      createdAt: comment.created_at,
    })),

    activity: activity.map((item) => ({
      id: item.id,
      taskId: item.task_id,
      userId: item.user_id,
      userName: item.user_name,
      action: item.action,
      createdAt: item.created_at,
    })),
  });
}

// Update task details
export function updateTask(req, res) {
  const taskId = Number(req.params.id);

  // Validate task ID
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "A valid task ID is required.",
    });
  }

  // Find existing task
  const existingTask = getTask(taskId);

  if (!existingTask) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  // Check board membership
  const membership = db
    .prepare(
      `
      SELECT role
      FROM board_members
      WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(existingTask.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this task.",
    });
  }

  // Check fields provided
  const hasField = (field) =>
    Object.prototype.hasOwnProperty.call(req.body ?? {}, field);

  // Preserve existing values
  const title = hasField("title")
    ? trimmedVal(req.body.title)
    : existingTask.title;

  const description = hasField("description")
    ? trimmedVal(req.body.description)
    : existingTask.description;

  const priority = hasField("priority")
    ? normalizePriority(req.body.priority)
    : existingTask.priority;

  const dueDate = hasField("dueDate")
    ? normalizeDate(req.body.dueDate)
    : existingTask.due_date;

  const assigneeId = hasField("assigneeId")
    ? validateAssignee(existingTask.board_id, req.body.assigneeId)
    : existingTask.assignee_id;

  // Validate updated values
  const validations = [
    {
      condition: !title,
      message: "Task title is required.",
    },
    {
      condition: !priorities.includes(priority),
      message: "Priority must be Low, Medium, or High.",
    },
    {
      condition: dueDate === undefined,
      message: "Please enter a valid due date in YYYY-MM-DD format.",
    },
    {
      condition: assigneeId === undefined,
      message: "Assignee must be an active member of this board.",
    },
  ];

  const error = validations.find(({ condition }) => condition);

  if (error) {
    return res.status(400).json({
      message: error.message,
    });
  }

  // Identify actual changes
  const changes = [];

  if (title !== existingTask.title) {
    changes.push(`Updated task title to "${title}"`);
  }

  if (description !== existingTask.description) {
    changes.push("Updated task description");
  }

  if (priority !== existingTask.priority) {
    changes.push(`Changed priority to ${priority}`);
  }

  if (dueDate !== existingTask.due_date) {
    changes.push(
      dueDate ? `Changed due date to ${dueDate}` : "Removed task due date",
    );
  }

  if (assigneeId !== existingTask.assignee_id) {
    changes.push(
      assigneeId
        ? `Assigned task to user ${assigneeId}`
        : "Removed task assignee",
    );
  }

  // Nothing changed
  if (changes.length === 0) {
    return res.status(200).json({
      message: "No changes detected.",
      task: serializeTask(existingTask),
    });
  }

  try {
    const updateTaskTransaction = db.transaction(() => {
      // Update task
      db.prepare(
        `
        UPDATE tasks
        SET
          title = ?,
          description = ?,
          priority = ?,
          due_date = ?,
          assignee_id = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
      ).run(title, description, priority, dueDate, assigneeId, taskId);

      // Record each actual change
      for (const action of changes) {
        logActivity(taskId, req.user.id, action);
      }
    });

    updateTaskTransaction();

    const updatedTask = getTask(taskId);

    return res.status(200).json({
      message: "Task updated successfully.",
      task: serializeTask(updatedTask),
    });
  } catch (error) {
    console.error("Task update failed:", error);

    return res.status(500).json({
      message: "Unable to update the task. Please try again.",
    });
  }
}

// Move task between columns or reorder within the same column
export function moveTask(req, res) {
  const taskId = Number(req.params.id);
  const columnId = Number(req.body?.columnId);
  const requestedPosition = req.body?.position;

  // Validate task ID
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "A valid task ID is required.",
    });
  }

  // Validate destination column ID
  if (!Number.isSafeInteger(columnId) || columnId <= 0) {
    return res.status(400).json({
      message: "A valid destination column ID is required.",
    });
  }

  // Validate position (zero-based)
  if (!Number.isSafeInteger(requestedPosition) || requestedPosition < 0) {
    return res.status(400).json({
      message: "A valid non-negative position is required.",
    });
  }

  // Find existing task
  const existingTask = getTask(taskId);

  if (!existingTask) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  // Check board membership
  const membership = db
    .prepare(
      `
      SELECT role
      FROM board_members
      WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(existingTask.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this task.",
    });
  }

  // Find destination column
  const destinationColumn = getColumn(columnId);

  if (!destinationColumn) {
    return res.status(404).json({
      message: "Destination column not found.",
    });
  }

  // Ensure destination column belongs to the same board
  if (destinationColumn.board_id !== existingTask.board_id) {
    return res.status(400).json({
      message: "Destination column must belong to the same board.",
    });
  }

  const sourceColumnId = existingTask.column_id;
  const oldPosition = existingTask.position;

  // Calculate destination column task count
  const destinationCount = db
    .prepare(
      `
      SELECT COUNT(*) AS count
      FROM tasks
      WHERE column_id = ?
      `,
    )
    .get(columnId).count;

  const isSameColumn = sourceColumnId === columnId;

  // Maximum valid zero-based position
  const maxPosition = isSameColumn ? destinationCount - 1 : destinationCount;

  if (requestedPosition > maxPosition) {
    return res.status(400).json({
      message: `Position must be between 0 and ${maxPosition}.`,
    });
  }

  const newPosition = requestedPosition + 1;

  // Check whether anything actually changes
  if (isSameColumn && oldPosition === newPosition) {
    return res.status(200).json({
      message: "Task is already at the requested position.",
      task: serializeTask(existingTask),
    });
  }

  try {
    const moveTaskTransaction = db.transaction(() => {
      // Temporarily remove the task from its current position
      db.prepare(
        `
        UPDATE tasks
        SET position = 0
        WHERE id = ?
        `,
      ).run(taskId);

      if (isSameColumn) {
        if (newPosition < oldPosition) {
          // Move task upward
          db.prepare(
            `
            UPDATE tasks
            SET position = position + 1
            WHERE column_id = ?
              AND position >= ?
              AND position < ?
            `,
          ).run(columnId, newPosition, oldPosition);
        } else {
          // Move task downward
          db.prepare(
            `
            UPDATE tasks
            SET position = position - 1
            WHERE column_id = ?
              AND position > ?
              AND position <= ?
            `,
          ).run(columnId, oldPosition, newPosition);
        }
      } else {
        // Close the gap in the source column
        db.prepare(
          `
          UPDATE tasks
          SET position = position - 1
          WHERE column_id = ?
            AND position > ?
          `,
        ).run(sourceColumnId, oldPosition);

        // Open a position in the destination column
        db.prepare(
          `
          UPDATE tasks
          SET position = position + 1
          WHERE column_id = ?
            AND position >= ?
          `,
        ).run(columnId, newPosition);

        // Change the task's column
        db.prepare(
          `
          UPDATE tasks
          SET column_id = ?
          WHERE id = ?
          `,
        ).run(columnId, taskId);
      }

      // Assign the final position
      db.prepare(
        `
        UPDATE tasks
        SET position = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
      ).run(newPosition, taskId);

      // Record movement activity
      const action = isSameColumn
        ? `Reordered task in ${destinationColumn.name}`
        : `Moved task from ${existingTask.column_name} to ${destinationColumn.name}`;

      logActivity(taskId, req.user.id, action);
    });

    moveTaskTransaction();

    const movedTask = getTask(taskId);

    return res.status(200).json({
      message: "Task moved successfully.",
      task: serializeTask(movedTask),
    });
  } catch (error) {
    console.error("Task movement failed:", error);

    return res.status(500).json({
      message: "Unable to move the task. Please try again.",
    });
  }
}

// Delete a task
export function deleteTask(req, res) {
  const taskId = Number(req.params.id);

  // Validate task ID
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "A valid task ID is required.",
    });
  }

  // Find existing task
  const existingTask = getTask(taskId);

  if (!existingTask) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  // Check board membership
  const membership = db
    .prepare(
      `
      SELECT role
      FROM board_members
      WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(existingTask.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this task.",
    });
  }

  try {
    const deleteTaskTransaction = db.transaction(() => {
      // Delete the task
      db.prepare(
        `
        DELETE FROM tasks
        WHERE id = ?
        `,
      ).run(taskId);

      // Renumber remaining tasks in the same column
      const remainingTasks = db
        .prepare(
          `
          SELECT id
          FROM tasks
          WHERE column_id = ?
          ORDER BY position ASC, id ASC
          `,
        )
        .all(existingTask.column_id);

      const updatePosition = db.prepare(
        `
        UPDATE tasks
        SET position = ?
        WHERE id = ?
        `,
      );

      remainingTasks.forEach((task, index) => {
        updatePosition.run(index + 1, task.id);
      });
    });

    deleteTaskTransaction();

    return res.status(200).json({
      message: "Task deleted successfully.",
      taskId,
    });
  } catch (error) {
    console.error("Task deletion failed:", error);

    return res.status(500).json({
      message: "Unable to delete the task. Please try again.",
    });
  }
}

// Get board tasks with search and filters
export function getBoardTasks(req, res) {
  const boardId = Number(req.params.id);

  // Validate board ID
  if (!Number.isSafeInteger(boardId) || boardId <= 0) {
    return res.status(400).json({
      message: "A valid board ID is required.",
    });
  }

  // Read query parameters
  const search = trimmedVal(req.query.search);
  const priority = req.query.priority;
  const assigneeId = req.query.assigneeId;
  const columnId = req.query.columnId;

  // Validate priority
  if (priority !== undefined && !priorities.includes(priority)) {
    return res.status(400).json({
      message: "Priority must be Low, Medium, or High.",
    });
  }

  // Validate assignee ID
  let parsedAssigneeId;

  if (assigneeId !== undefined) {
    parsedAssigneeId = Number(assigneeId);

    if (!Number.isSafeInteger(parsedAssigneeId) || parsedAssigneeId <= 0) {
      return res.status(400).json({
        message: "A valid assignee ID is required.",
      });
    }

    // Assignee must be an active member of this board
    const validAssignee = db
      .prepare(
        `
        SELECT bm.user_id
        FROM board_members bm
        JOIN users u ON u.id = bm.user_id
        WHERE bm.board_id = ?
          AND bm.user_id = ?
          AND u.is_deleted = 0
        `,
      )
      .get(boardId, parsedAssigneeId);

    if (!validAssignee) {
      return res.status(400).json({
        message: "Assignee must be an active member of this board.",
      });
    }
  }

  // Validate column ID
  let parsedColumnId;

  if (columnId !== undefined) {
    parsedColumnId = Number(columnId);

    if (!Number.isSafeInteger(parsedColumnId) || parsedColumnId <= 0) {
      return res.status(400).json({
        message: "A valid column ID is required.",
      });
    }

    const validColumn = db
      .prepare(
        `
        SELECT id
        FROM columns
        WHERE id = ? AND board_id = ?
        `,
      )
      .get(parsedColumnId, boardId);

    if (!validColumn) {
      return res.status(400).json({
        message: "Column does not belong to this board.",
      });
    }
  }

  // Build SQL conditions dynamically
  const conditions = ["t.board_id = ?"];
  const params = [boardId];

  if (search) {
    conditions.push(
      "(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\')",
    );

    // Escape LIKE wildcard characters
    const escapedSearch = search.replace(/[\\%_]/g, "\\$&");
    const searchPattern = `%${escapedSearch}%`;

    params.push(searchPattern, searchPattern);
  }

  if (priority !== undefined) {
    conditions.push("t.priority = ?");
    params.push(priority);
  }

  if (parsedAssigneeId !== undefined) {
    conditions.push("t.assignee_id = ?");
    params.push(parsedAssigneeId);
  }

  if (parsedColumnId !== undefined) {
    conditions.push("t.column_id = ?");
    params.push(parsedColumnId);
  }

  try {
    // Retrieve matching tasks
    const tasks = db
      .prepare(
        `
        SELECT
          t.*,
          assignee.name AS assignee_name,
          CASE
            WHEN creator.is_deleted = 1 THEN 'Deleted user'
            ELSE creator.name
          END AS creator_name,
          column_ref.name AS column_name,
          (
            SELECT COUNT(*)
            FROM comments c
            WHERE c.task_id = t.id
          ) AS comment_count
        FROM tasks t
        LEFT JOIN users assignee
          ON assignee.id = t.assignee_id
          AND assignee.is_deleted = 0
        JOIN users creator
          ON creator.id = t.created_by
        JOIN columns column_ref
          ON column_ref.id = t.column_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY
          column_ref.position ASC,
          t.position ASC,
          t.id ASC
        `,
      )
      .all(...params);

    return res.status(200).json({
      boardId,
      count: tasks.length,
      tasks: tasks.map((task) => ({
        ...serializeTask(task),
        commentCount: task.comment_count,
      })),
    });
  } catch (error) {
    console.error("Fetching board tasks failed:", error);

    return res.status(500).json({
      message: "Unable to retrieve board tasks. Please try again.",
    });
  }
}

// Create a comment on a task
export function createComment(req, res) {
  const taskId = Number(req.params.id);

  // Validate task ID
  if (!Number.isSafeInteger(taskId) || taskId <= 0) {
    return res.status(400).json({
      message: "A valid task ID is required.",
    });
  }

  // Find task
  const task = getTask(taskId);

  if (!task) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  // Check board membership
  const membership = db
    .prepare(
      `
      SELECT role
      FROM board_members
      WHERE board_id = ? AND user_id = ?
      `,
    )
    .get(task.board_id, req.user.id);

  if (!membership) {
    return res.status(403).json({
      message: "You do not have access to this task.",
    });
  }

  // Validate comment content
  const content = trimmedVal(req.body?.content);

  if (!content) {
    return res.status(400).json({
      message: "Comment content is required.",
    });
  }

  try {
    const createCommentTransaction = db.transaction(() => {
      // Insert comment
      const result = db
        .prepare(
          `
          INSERT INTO comments (task_id, user_id, content)
          VALUES (?, ?, ?)
          `,
        )
        .run(taskId, req.user.id, content);

      const commentId = Number(result.lastInsertRowid);

      // Record comment activity
      logActivity(taskId, req.user.id, "Added a comment");

      return commentId;
    });

    const commentId = createCommentTransaction();

    // Retrieve created comment with author information
    const comment = db
      .prepare(
        `
        SELECT
          c.id,
          c.task_id,
          c.user_id,
          u.name AS user_name,
          c.content,
          c.created_at
        FROM comments c
        JOIN users u ON u.id = c.user_id
        WHERE c.id = ?
        `,
      )
      .get(commentId);

    return res.status(201).json({
      message: "Comment added successfully.",
      comment: {
        id: comment.id,
        taskId: comment.task_id,
        userId: comment.user_id,
        userName: comment.user_name,
        content: comment.content,
        createdAt: comment.created_at,
      },
    });
  } catch (error) {
    console.error("Comment creation failed:", error);

    return res.status(500).json({
      message: "Unable to add the comment. Please try again.",
    });
  }
}

// Delete a comment
export function deleteComment(req, res) {
  const commentId = Number(req.params.id);

  // Validate comment ID
  if (!Number.isSafeInteger(commentId) || commentId <= 0) {
    return res.status(400).json({
      message: "A valid comment ID is required.",
    });
  }

  // Find comment and its associated task
  const comment = db
    .prepare(
      `
      SELECT
        c.id,
        c.task_id,
        c.user_id,
        t.board_id
      FROM comments c
      JOIN tasks t ON t.id = c.task_id
      WHERE c.id = ?
      `,
    )
    .get(commentId);

  if (!comment) {
    return res.status(404).json({
      message: "Comment not found.",
    });
  }

  // Only the comment author can delete it
  if (comment.user_id !== req.user.id) {
    return res.status(403).json({
      message: "You can only delete your own comments.",
    });
  }

  try {
    const deleteCommentTransaction = db.transaction(() => {
      // Delete the comment
      db.prepare(
        `
        DELETE FROM comments
        WHERE id = ?
        `,
      ).run(commentId);

      // Record activity
      logActivity(comment.task_id, req.user.id, "Deleted a comment");
    });

    deleteCommentTransaction();

    return res.status(200).json({
      message: "Comment deleted successfully.",
      commentId,
    });
  } catch (error) {
    console.error("Comment deletion failed:", error);

    return res.status(500).json({
      message: "Unable to delete the comment. Please try again.",
    });
  }
}
