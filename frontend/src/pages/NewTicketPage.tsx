import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError, api } from "../api";
import {
  SUGGEST_THRESHOLD,
  type CategoryOut,
  type SuggestCategoryResponse,
} from "../types";

export function NewTicketPage() {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryOut[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");

  const [suggestion, setSuggestion] = useState<SuggestCategoryResponse | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getCategories()
      .then((list) => {
        setCategories(list);
        if (list.length > 0) {
          setCategoryId(list[0].id);
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Не удалось загрузить категории.");
      });
  }, []);

  useEffect(() => {
    const combined = `${title.trim()} ${body.trim()}`.trim();
    if (combined.length < 5) {
      setSuggestion(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const res = await api.suggestCategory({ title, body });
        if (!cancelled) {
          setSuggestion(res.confidence >= SUGGEST_THRESHOLD ? res : null);
        }
      } catch {
        if (!cancelled) setSuggestion(null);
      } finally {
        if (!cancelled) setSuggestLoading(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [title, body]);

  function applySuggestion() {
    if (!suggestion) return;
    const match = categories.find((cat) => cat.slug === suggestion.slug);
    if (match) {
      setCategoryId(match.id);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (categoryId === "") {
      setError("Выберите категорию заявки.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await api.createTicket({
        title: title.trim(),
        body: body.trim(),
        category_id: Number(categoryId),
      });
      navigate(`/tickets/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать заявку.");
    } finally {
      setSubmitting(false);
    }
  }

  const matchedSuggestedCategory = suggestion
    ? categories.find((cat) => cat.slug === suggestion.slug)
    : null;

  return (
    <div>
      <div className="page-header">
        <h1>Новая заявка</h1>
        <Link to="/" className="btn btn-secondary">
          К списку
        </Link>
      </div>

      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="ticket-title">Кратко о проблеме</label>
            <input
              id="ticket-title"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Не подключается VPN из дома"
            />
          </div>

          <div className="field">
            <label htmlFor="ticket-body">Подробное описание</label>
            <textarea
              id="ticket-body"
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Опишите, что произошло, текст ошибки и когда это началось"
            />
          </div>

          {suggestLoading && (
            <p className="muted" style={{ marginTop: 0 }}>
              Подбираем подходящую категорию…
            </p>
          )}

          {suggestion && matchedSuggestedCategory && (
            <div className="suggest-banner" role="status">
              <div>
                <strong>Похоже, это категория «{suggestion.title}»</strong>{" "}
                <span className="muted">
                  (уверенность {Math.round(suggestion.confidence * 100)}%)
                </span>
              </div>
              {Number(categoryId) !== matchedSuggestedCategory.id ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={applySuggestion}
                >
                  Выбрать «{suggestion.title}»
                </button>
              ) : (
                <span className="muted">Уже выбрана</span>
              )}
            </div>
          )}

          <div className="field">
            <label htmlFor="ticket-category">Категория</label>
            <select
              id="ticket-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Отправляем…" : "Отправить заявку"}
          </button>
        </form>
      </div>
    </div>
  );
}
