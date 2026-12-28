export type Role = "employee" | "agent" | "admin";

export type TicketStatus = "new" | "in_progress" | "resolved" | "closed";

export type TicketScope = "queue" | "mine" | "all";

export interface UserShort {
  id: number;
  email: string;
  full_name: string;
  role: Role;
}

export interface UserOut extends UserShort {
  is_active: boolean;
  created_at: string;
}

export interface CategoryOut {
  id: number;
  slug: string;
  title: string;
}

export interface CommentOut {
  id: number;
  ticket_id: number;
  author: UserShort;
  body: string;
  created_at: string;
}

export interface TicketListItem {
  id: number;
  title: string;
  body: string;
  status: TicketStatus;
  category: CategoryOut;
  author: UserShort;
  assignee: UserShort | null;
  comments_count: number;
  created_at: string;
  updated_at: string;
}

export interface TicketDetail extends TicketListItem {
  comments: CommentOut[];
}

export interface PaginatedResponse<T> {
  count: number;
  page: number;
  limit: number;
  results: T[];
}

export interface SuggestCategoryResponse {
  slug: string;
  title: string;
  confidence: number;
}

export const ROLE_LABELS: Record<Role, string> = {
  employee: "Сотрудник",
  agent: "Агент",
  admin: "Администратор",
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "Новая",
  in_progress: "В работе",
  resolved: "Решена",
  closed: "Закрыта",
};

export const SUGGEST_THRESHOLD = Number(import.meta.env.VITE_SUGGEST_THRESHOLD ?? 0.4);
