import type {
  CategoryOut,
  CommentOut,
  PaginatedResponse,
  Role,
  SuggestCategoryResponse,
  TicketDetail,
  TicketListItem,
  TicketScope,
  TicketStatus,
  UserOut,
} from "./types";

const TOKEN_KEY = "helpdesk_access_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(path, { ...init, headers });

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    let message = `Ошибка запроса (${response.status})`;
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === "string") {
        message = detail;
      } else if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0] as { msg?: string; loc?: unknown[] };
        const loc = Array.isArray(first.loc) ? first.loc.join(".") : "";
        message = loc ? `${loc}: ${first.msg ?? "некорректное значение"}` : (first.msg ?? message);
      }
    }
    throw new ApiError(response.status, message);
  }

  return data as T;
}

export const api = {
  register(payload: { email: string; full_name: string; password: string }) {
    return request<UserOut>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ access_token: string; token_type: "bearer" }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return request<UserOut>("/api/users/me");
  },

  getCategories() {
    return request<CategoryOut[]>("/api/categories");
  },

  createCategory(payload: { slug: string; title: string }) {
    return request<CategoryOut>("/api/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateCategory(categoryId: number, payload: { title: string }) {
    return request<CategoryOut>(`/api/categories/${categoryId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteCategory(categoryId: number) {
    return request<void>(`/api/categories/${categoryId}`, {
      method: "DELETE",
    });
  },

  getTickets(params: {
    page?: number;
    limit?: number;
    status?: TicketStatus | "";
    category?: string;
    scope?: TicketScope;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.status) query.set("status", params.status);
    if (params.category) query.set("category", params.category);
    if (params.scope) query.set("scope", params.scope);
    const qs = query.toString();
    return request<PaginatedResponse<TicketListItem>>(`/api/tickets${qs ? `?${qs}` : ""}`);
  },

  createTicket(payload: { title: string; body: string; category_id: number }) {
    return request<TicketDetail>("/api/tickets", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getTicket(ticketId: number) {
    return request<TicketDetail>(`/api/tickets/${ticketId}`);
  },

  updateTicket(
    ticketId: number,
    payload: {
      title?: string;
      body?: string;
      category_id?: number;
      status?: TicketStatus;
      assignee_id?: number | null;
    },
  ) {
    return request<TicketDetail>(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteTicket(ticketId: number) {
    return request<void>(`/api/tickets/${ticketId}`, {
      method: "DELETE",
    });
  },

  suggestCategory(payload: { title: string; body: string }) {
    return request<SuggestCategoryResponse>("/api/tickets/suggest-category", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createComment(ticketId: number, payload: { body: string }) {
    return request<CommentOut>(`/api/tickets/${ticketId}/comments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteComment(commentId: number) {
    return request<void>(`/api/comments/${commentId}`, {
      method: "DELETE",
    });
  },

  getUsers(params: { page?: number; limit?: number; role?: Role | "" }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.role) query.set("role", params.role);
    const qs = query.toString();
    return request<PaginatedResponse<UserOut>>(`/api/users${qs ? `?${qs}` : ""}`);
  },

  createUser(payload: { email: string; full_name: string; password: string; role: Role }) {
    return request<UserOut>("/api/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    userId: number,
    payload: { full_name?: string; role?: Role; is_active?: boolean; password?: string },
  ) {
    return request<UserOut>(`/api/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
