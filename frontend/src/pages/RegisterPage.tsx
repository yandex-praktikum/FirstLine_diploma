import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../api";
import { useAuth } from "../auth";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(email.trim(), fullName.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось завершить регистрацию.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-box">
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Регистрация сотрудника</h1>
        <p className="muted">
          После регистрации вы сможете создавать заявки и отслеживать их статус.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="reg-name">Имя и фамилия</label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={1}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Иван Иванов"
            />
          </div>

          <div className="field">
            <label htmlFor="reg-email">Рабочий email</label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ivanov@company.example.com"
            />
          </div>

          <div className="field">
            <label htmlFor="reg-password">Пароль (от 8 символов)</label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Создаём аккаунт…" : "Зарегистрироваться"}
          </button>
        </form>

        <p className="muted" style={{ marginTop: "1rem", marginBottom: 0 }}>
          Уже есть учётная запись? <Link to="/login">Войти</Link>
        </p>
      </div>
    </div>
  );
}
