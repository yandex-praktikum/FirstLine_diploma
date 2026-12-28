import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, api } from "../api";
import { useAuth } from "../auth";
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type CategoryOut,
  type TicketDetail,
  type TicketStatus,
  type UserOut,
} from "../types";

const AGENT_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  new: ["new", "in_progress"],
  in_progress: ["in_progress", "resolved"],
  resolved: ["resolved", "in_progress", "closed"],
  closed: ["closed"],
};

const ALL_STATUSES: TicketStatus[] = ["new", "in_progress", "resolved", "closed"];

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ticketId = Number(id);
  const { user } = useAuth();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [categories, setCategories] = useState<CategoryOut[]>([]);
  const [assignees, setAssignees] = useState<UserOut[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number>(0);

  const [commentBody, setCommentBody] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, cats] = await Promise.all([api.getTicket(ticketId), api.getCategories()]);
      setTicket(detail);
      setCategories(cats);
      setEditTitle(detail.title);
      setEditBody(detail.body);
      setEditCategoryId(detail.category.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить заявку.");
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    if (user?.role !== "admin") return;
    Promise.all([
      api.getUsers({ page: 1, limit: 100, role: "agent" }),
      api.getUsers({ page: 1, limit: 100, role: "admin" }),
    ])
      .then(([agentsRes, adminsRes]) => {
        const active = [...agentsRes.results, ...adminsRes.results].filter((u) => u.is_active);
        setAssignees(active);
      })
      .catch(() => {});
  }, [user?.role]);

  async function patchTicket(
    payload: Parameters<typeof api.updateTicket>[1],
    successMessage?: string,
  ) {
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await api.updateTicket(ticketId, payload);
      setTicket(updated);
      setEditTitle(updated.title);
      setEditBody(updated.body);
      setEditCategoryId(updated.category.id);
      if (successMessage) setActionSuccess(successMessage);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не удалось обновить заявку.");
    }
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();
    await patchTicket(
      {
        title: editTitle.trim(),
        body: editBody.trim(),
        category_id: editCategoryId,
      },
      "Изменения сохранены.",
    );
    setEditing(false);
  }

  async function handleAddComment(event: FormEvent) {
    event.preventDefault();
    if (!commentBody.trim()) return;
    setActionError(null);
    setCommentSubmitting(true);
    try {
      const created = await api.createComment(ticketId, { body: commentBody.trim() });
      setTicket((prev) =>
        prev
          ? {
              ...prev,
              comments: [...prev.comments, created],
              comments_count: prev.comments_count + 1,
            }
          : prev,
      );
      setCommentBody("");
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не удалось добавить комментарий.");
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    setActionError(null);
    try {
      await api.deleteComment(commentId);
      setTicket((prev) =>
        prev
          ? {
              ...prev,
              comments: prev.comments.filter((c) => c.id !== commentId),
              comments_count: Math.max(0, prev.comments_count - 1),
            }
          : prev,
      );
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не удалось удалить комментарий.");
    }
  }

  async function handleDeleteTicket() {
    if (!window.confirm("Удалить заявку вместе со всеми комментариями?")) return;
    setActionError(null);
    try {
      await api.deleteTicket(ticketId);
      navigate("/", { replace: true });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Не удалось удалить заявку.");
    }
  }

  if (loading) {
    return <p className="muted">Загружаем карточку заявки…</p>;
  }

  if (error || !ticket) {
    return (
      <div className="card">
        <div className="alert alert-error">{error ?? "Заявка не найдена."}</div>
        <Link to="/" className="btn btn-secondary">
          Вернуться к списку
        </Link>
      </div>
    );
  }

  const isAdmin = user?.role === "admin";
  const isAgent = user?.role === "agent";
  const isEmployeeOwner = user?.role === "employee" && ticket.author.id === user.id;

  const canEditText = isAdmin || (isEmployeeOwner && ticket.status === "new");
  const canAgentTake =
    isAgent && ticket.status !== "closed" && ticket.assignee === null && user !== null;
  const canChangeStatus = isAdmin || (isAgent && ticket.status !== "closed");
  const canChangeCategory = isAdmin || (isAgent && ticket.status !== "closed");
  const canComment = isAdmin || ticket.status !== "closed";
  const statusOptions = isAdmin ? ALL_STATUSES : AGENT_TRANSITIONS[ticket.status];

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/" className="muted">
            ← Все заявки
          </Link>
          <h1 style={{ marginTop: "0.25rem" }}>
            #{ticket.id} {ticket.title}
          </h1>
        </div>
        <span className={`badge badge-status-${ticket.status}`}>
          {STATUS_LABELS[ticket.status]}
        </span>
      </div>

      {actionError && <div className="alert alert-error">{actionError}</div>}
      {actionSuccess && <div className="alert alert-success">{actionSuccess}</div>}

      <div className="card">
        <div className="meta" style={{ marginTop: 0, marginBottom: "1rem" }}>
          <span>Категория: <strong>{ticket.category.title}</strong></span>
          <span>Автор: {ticket.author.full_name} ({ticket.author.email})</span>
          <span>
            Исполнитель:{" "}
            <strong>{ticket.assignee ? ticket.assignee.full_name : "не назначен"}</strong>
          </span>
          <span>Создана: {new Date(ticket.created_at).toLocaleString("ru-RU")}</span>
        </div>

        {!editing ? (
          <>
            <p style={{ whiteSpace: "pre-wrap", marginTop: 0 }}>{ticket.body}</p>
            <div className="actions-row" style={{ marginTop: "1rem" }}>
              {canAgentTake && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => patchTicket({ assignee_id: user.id }, "Заявка взята в работу.")}
                >
                  Взять в работу
                </button>
              )}

              {canEditText && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditing(true)}
                >
                  Редактировать текст
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleDeleteTicket}
                >
                  Удалить заявку
                </button>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveEdit}>
            <div className="field">
              <label htmlFor="edit-title">Заголовок</label>
              <input
                id="edit-title"
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-body">Описание</label>
              <textarea
                id="edit-body"
                required
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-cat">Категория</label>
              <select
                id="edit-cat"
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(Number(e.target.value))}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="actions-row">
              <button type="submit" className="btn btn-primary btn-sm">
                Сохранить
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditing(false)}
              >
                Отмена
              </button>
            </div>
          </form>
        )}

        {(canChangeStatus || canChangeCategory || isAdmin) && (
          <div
            className="grid-2"
            style={{
              marginTop: "1.25rem",
              paddingTop: "1rem",
              borderTop: "1px solid var(--border)",
            }}
          >
            {canChangeStatus && (
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="ticket-status-select">Статус</label>
                <select
                  id="ticket-status-select"
                  value={ticket.status}
                  onChange={(e) =>
                    patchTicket(
                      { status: e.target.value as TicketStatus },
                      "Статус заявки обновлён.",
                    )
                  }
                >
                  {statusOptions.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canChangeCategory && (
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="ticket-cat-select">Категория</label>
                <select
                  id="ticket-cat-select"
                  value={ticket.category.id}
                  onChange={(e) =>
                    patchTicket(
                      { category_id: Number(e.target.value) },
                      "Категория заявки обновлена.",
                    )
                  }
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isAdmin && (
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="ticket-assignee-select">Исполнитель (админ)</label>
                <select
                  id="ticket-assignee-select"
                  value={ticket.assignee ? String(ticket.assignee.id) : ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    void patchTicket(
                      { assignee_id: raw === "" ? null : Number(raw) },
                      "Исполнитель обновлён.",
                    );
                  }}
                >
                  <option value="">Не назначен</option>
                  {assignees.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.full_name} ({ROLE_LABELS[person.role]})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Комментарии ({ticket.comments.length})</h2>

        {ticket.comments.length === 0 ? (
          <p className="muted">Пока нет комментариев.</p>
        ) : (
          ticket.comments.map((comment) => (
            <div key={comment.id} className="comment-item">
              <div className="comment-head">
                <div className="actions-row">
                  <strong>{comment.author.full_name}</strong>
                  <span className={`badge badge-role-${comment.author.role}`}>
                    {ROLE_LABELS[comment.author.role]}
                  </span>
                  <span className="muted">
                    {new Date(comment.created_at).toLocaleString("ru-RU")}
                  </span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDeleteComment(comment.id)}
                  >
                    Удалить
                  </button>
                )}
              </div>
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{comment.body}</p>
            </div>
          ))
        )}

        {canComment ? (
          <form onSubmit={handleAddComment} style={{ marginTop: "1rem" }}>
            <div className="field">
              <label htmlFor="new-comment">Новый комментарий</label>
              <textarea
                id="new-comment"
                required
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Напишите ответ или уточнение…"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={commentSubmitting}>
              {commentSubmitting ? "Отправляем…" : "Отправить комментарий"}
            </button>
          </form>
        ) : (
          <div className="alert alert-info" style={{ marginTop: "1rem", marginBottom: 0 }}>
            Заявка закрыта — новые комментарии недоступны.
          </div>
        )}
      </div>
    </div>
  );
}
