const TOKEN_KEY = "taskboard_token";

let unauthorizedHandler = null;

// Callback for handling unauthorized requests.
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// Get auth token.
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// Save or remove the auth token.
export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

// Clear auth token.
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// Custom API error class.
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Centralized HTTP request handler.
async function request(
  path,
  { method = "GET", body, skipAuthRedirect = false } = {},
) {
  const headers = {};
  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;

  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(
      data?.message || `Request failed (${response.status})`,
      response.status,
    );
  }

  return data;
}

// API endpoints grouped by resource.
export const api = {
  // Authentication and account management.
  auth: {
    register: (payload) =>
      request("/api/auth/register", {
        method: "POST",
        body: payload,
        skipAuthRedirect: true,
      }),

    login: (payload) =>
      request("/api/auth/login", {
        method: "POST",
        body: payload,
        skipAuthRedirect: true,
      }),

    me: () => request("/api/auth/me"),

    recentUsers: () =>
      request("/api/auth/recent-users", {
        skipAuthRedirect: true,
      }),

    deleteAccount: () =>
      request("/api/auth/me", {
        method: "DELETE",
      }),
  },

  // Board operations.
  boards: {
    list: () => request("/api/boards"),

    create: (payload) =>
      request("/api/boards", {
        method: "POST",
        body: payload,
      }),

    get: (boardId) => request(`/api/boards/${boardId}`),

    update: (boardId, payload) =>
      request(`/api/boards/${boardId}`, {
        method: "PUT",
        body: payload,
      }),

    remove: (boardId) =>
      request(`/api/boards/${boardId}`, {
        method: "DELETE",
      }),

    tasks: (boardId) => request(`/api/boards/${boardId}/tasks`),
  },

  // Board member operations.
  members: {
    add: (boardId, email) =>
      request(`/api/boards/${boardId}/members`, {
        method: "POST",
        body: { email },
      }),

    remove: (boardId, userId) =>
      request(`/api/boards/${boardId}/members/${userId}`, {
        method: "DELETE",
      }),

    leave: (boardId) =>
      request(`/api/boards/${boardId}/members/me`, {
        method: "DELETE",
      }),
  },

  // Column operations.
  columns: {
    create: (boardId, name) =>
      request(`/api/boards/${boardId}/columns`, {
        method: "POST",
        body: { name },
      }),

    update: (columnId, payload) =>
      request(`/api/columns/${columnId}`, {
        method: "PUT",
        body: payload,
      }),

    move: (columnId, position) =>
      request(`/api/columns/${columnId}/move`, {
        method: "PATCH",
        body: { position },
      }),

    remove: (columnId) =>
      request(`/api/columns/${columnId}`, {
        method: "DELETE",
      }),
  },

  // Task operations.
  tasks: {
    create: (columnId, payload) =>
      request(`/api/columns/${columnId}/tasks`, {
        method: "POST",
        body: payload,
      }),

    get: (taskId) => request(`/api/tasks/${taskId}`),

    update: (taskId, payload) =>
      request(`/api/tasks/${taskId}`, {
        method: "PUT",
        body: payload,
      }),

    move: (taskId, columnId, position) =>
      request(`/api/tasks/${taskId}/move`, {
        method: "PATCH",
        body: { columnId, position },
      }),

    remove: (taskId) =>
      request(`/api/tasks/${taskId}`, {
        method: "DELETE",
      }),

    // Search and filter board tasks.
    search: (boardId, params = {}) => {
      const searchParams = new URLSearchParams();

      if (params.search) {
        searchParams.set("search", params.search);
      }

      if (params.priority) {
        searchParams.set("priority", params.priority);
      }

      if (params.assigneeId) {
        searchParams.set("assigneeId", String(params.assigneeId));
      }

      if (params.columnId) {
        searchParams.set("columnId", String(params.columnId));
      }

      const queryString = searchParams.toString();

      return request(
        `/api/boards/${boardId}/tasks${queryString ? `?${queryString}` : ""}`,
      );
    },
  },

  // Task comment operations.
  comments: {
    create: (taskId, content) =>
      request(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: { content },
      }),

    remove: (commentId) =>
      request(`/api/comments/${commentId}`, {
        method: "DELETE",
      }),
  },
};
