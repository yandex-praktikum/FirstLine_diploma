import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import { useAuth } from "../auth";
import {
  STATUS_LABELS,
  type CategoryOut,
  type PaginatedResponse,
  type TicketListItem,
  type TicketScope,
  type TicketStatus,
} from "../types";

const LIMIT = 10;

export function TicketsPage() {
  const { user } = useAuth();

  const defaultScope: TicketScope = user?.role === "admin" ? "all" : "queue";
  const [scope, setScope] = useState<TicketScope>(defaultScope);
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<CategoryOut[]>([]);
  const [data, setData] = useState<PaginatedResponse<TicketListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setScope(user?.role === "admin" ? "all" : "queue");
    setPage(1);
  }, [user?.role]);

  useEffect(() => {
    api
      .getCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .getTickets({
        page,
        limit: LIMIT,
        status: statusFilter,
        category: categoryFilter,
        scope: user?.role === "employee" ? undefined : scope,
      })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Не удалось загрузить заявки.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, categoryFilter, scope, user?.role]);

  const totalPages = data ? Math.max(1, Math.ceil(data.count / data.limit)) : 1;

  const heading =
    user?.role === "employee"
      ? "Мои заявки"
      : user?.role === "admin"
        ? "Все заявки поддержки"
        : "Очередь первой линии";

  return (
    <div>
      <div className="page-header">
        <h1>{heading}</h1>
        <Link to="/tickets/new" className="btn btn-primary">
          + Новая заявка
        </Link>
      </div>

      <div className="filters">
        {user?.role !== "employee" && (
          <div className="tabs" role="tablist">
            {user?.role === "admin" && (
              <button
                type="button"
                className={`tab-btn ${scope === "all" ? "active" : ""}`}
                onClick={() => {
                  setScope("all");
                  setPage(1);
                }}
              >
                Все заявки
              </button>
            )}
            <button
              type="button"
              className={`tab-btn ${scope === "queue" ? "active" : ""}`}
              onClick={() => {
                setScope("queue");
                setPage(1);
              }}
            >
              Очередь
            </button>
            <button
              type="button"
              className={`tab-btn ${scope === "mine" ? "active" : ""}`}
              onClick={() => {
                setScope("mine");
                setPage(1);
              }}
            >
              Назначены на меня
            </button>
            {user?.role === "agent" && (
              <button
                type="button"
                className={`tab-btn ${scope === "all" ? "active" : ""}`}
                onClick={() => {
                  setScope("all");
                  setPage(1);
                }}
              >
                Все заявки
              </button>
            )}
          </div>
        )}

        <select
          className="inline-select"
          aria-label="Фильтр по статусу"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as TicketStatus | "");
            setPage(1);
          }}
        >
          <option value="">Все статусы</option>
          {(Object.keys(STATUS_LABELS) as TicketStatus[]).map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </select>

        <select
          className="inline-select"
          aria-label="Фильтр по категории"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Все категории</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.title}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Загружаем заявки…</p>
        ) : !data || data.results.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            Заявок по выбранным условиям пока нет.
          </p>
        ) : (
          <>
            {data.results.map((ticket) => (
              <div key={ticket.id} className="ticket-row">
                <div>
                  <Link to={`/tickets/${ticket.id}`} className="ticket-title">
                    #{ticket.id} {ticket.title}
                  </Link>
                  <div className="meta">
                    <span>Категория: {ticket.category.title}</span>
                    <span>Автор: {ticket.author.full_name}</span>
                    <span>
                      Исполнитель: {ticket.assignee ? ticket.assignee.full_name : "не назначен"}
                    </span>
                    <span>Комментариев: {ticket.comments_count}</span>
                  </div>
                </div>
                <span className={`badge badge-status-${ticket.status}`}>
                  {STATUS_LABELS[ticket.status]}
                </span>
              </div>
            ))}

            <div className="pagination">
              <span className="muted">
                Всего: {data.count} · Страница {data.page} из {totalPages}
              </span>
              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Назад
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Вперёд
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
