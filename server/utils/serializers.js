//Convert database member to JSON objects with camelCase keys

export function serializeMember(member) {
  return {
    id: member.id,
    userId: member.user_id,
    name: member.name,
    email: member.email,
    role: member.role,
    joinedAt: member.created_at,
  };
}

//Convert database task row to JSON objects with camelCase keys
export function serializeTask(task) {
  return {
    id: task.id,
    boardId: task.board_id,
    columnId: task.column_id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    dueDate: task.due_date,
    assigneeId: task.assignee_id,
    assigneeName: task.assignee_name,
    creatorId: task.created_by,
    creatorName: task.creator_name,
    columnName: task.column_name,
    position: task.position,
    createdAt: task.created_at,
    updatedAt: task.updated_at,
  };
}
