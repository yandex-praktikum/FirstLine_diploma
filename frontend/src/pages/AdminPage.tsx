import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { ApiError, api } from "../api";
import { useAuth } from "../auth";
import {
  ROLE_LABELS,
  type CategoryOut,
  type PaginatedResponse,
  type Role,
  type UserOut,
} from "../types";

type AdminTab = "users" | "categories";

export function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>("users");

  const [roleFilter, setRoleFilter] = useState<Role | "">("");
  const [usersPage, setUsersPage] = useState(1);
  const [usersData, setUsersData] = useState<PaginatedResponse<UserOut> | null>(null);
  const [categories, setCategories] = useState<CategoryOut[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("agent");

  const [newCatSlug, setNewCatSlug] = useState("");
  const [newCatTitle, setNewCatTitle] = useState("");

  const loadUsers = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getUsers({ page: usersPage, limit: 10, role: roleFilter });
      setUsersData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить пользователей.");
    }
  }, [usersPage, roleFilter]);

  const loadCategories = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getCategories();
      setCategories(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось загрузить категории.");
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") return;
    if (tab === "users") {
      void loadUsers();
    } else {
      void loadCategories();
    }
  }, [tab, user?.role, loadUsers, loadCategories]);

  if (user && user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  async function handleCreateUser(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await api.createUser({
        email: newEmail.trim(),
        full_name: newFullName.trim(),
        password: newPassword,
        role: newRole,
      });
      setNewEmail("");
      setNewFullName("");
      setNewPassword("");
      setSuccess("Пользователь создан.");
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать пользователя.");
    }
  }

  async function handleUpdateUser(
    target: UserOut,
    payload: Parameters<typeof api.updateUser>[1],
    msg: string,
  ) {
    setError(null);
    setSuccess(null);
    try {
      await api.updateUser(target.id, payload);
      setSuccess(msg);
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось обновить пользователя.");
    }
  }

  async function handleResetPassword(target: UserOut) {
    const nextPassword = window.prompt(
      `Новый пароль для ${target.email} (минимум 8 символов):`,
    );
    if (!nextPassword) return;
    await handleUpdateUser(target, { password: nextPassword }, "Пароль обновлён.");
  }

  async function handleCreateCategory(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await api.createCategory({
        slug: newCatSlug.trim().toLowerCase(),
        title: newCatTitle.trim(),
      });
      setNewCatSlug("");
      setNewCatTitle("");
      setSuccess("Категория создана.");
      await loadCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось создать категорию.");
    }
  }

  async function handleRenameCategory(cat: CategoryOut) {
    const nextTitle = window.prompt(`Новое название для категории "${cat.slug}":`, cat.title);
    if (!nextTitle || nextTitle.trim() === cat.title) return;
    setError(null);
    setSuccess(null);
    try {
      await api.updateCategory(cat.id, { title: nextTitle.trim() });
      setSuccess("Категория переименована.");
      await loadCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось переименовать категорию.");
    }
  }

  async function handleDeleteCategory(cat: CategoryOut) {
    if (!window.confirm(`Удалить категорию «${cat.title}» (${cat.slug})?`)) return;
    setError(null);
    setSuccess(null);
    try {
      await api.deleteCategory(cat.id);
      setSuccess("Категория удалена.");
      await loadCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Не удалось удалить категорию.");
    }
  }

  const totalUserPages = usersData
    ? Math.max(1, Math.ceil(usersData.count / usersData.limit))
    : 1;

  return (
    <div>
      <div className="page-header">
        <h1>Кабинет администратора</h1>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === "users" ? "active" : ""}`}
            onClick={() => setTab("users")}
          >
            Пользователи
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === "categories" ? "active" : ""}`}
            onClick={() => setTab("categories")}
          >
            Категории
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {tab === "users" ? (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Создать пользователя</h2>
            <form onSubmit={handleCreateUser} className="grid-2">
              <div className="field">
                <label htmlFor="admin-u-name">Имя</label>
                <input
                  id="admin-u-name"
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="admin-u-email">Email</label>
                <input
                  id="admin-u-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="admin-u-pass">Пароль (от 8 символов)</label>
                <input
                  id="admin-u-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="admin-u-role">Роль</label>
                <select
                  id="admin-u-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                >
                  {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button type="submit" className="btn btn-primary">
                  Создать
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <div className="page-header" style={{ marginBottom: "0.75rem" }}>
              <h2 style={{ margin: 0 }}>Пользователи</h2>
              <select
                className="inline-select"
                aria-label="Фильтр по роли"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as Role | "");
                  setUsersPage(1);
                }}
              >
                <option value="">Все роли</option>
                {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            {usersData && (
              <>
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Имя и email</th>
                      <th>Роль</th>
                      <th>Статус</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersData.results.map((item) => {
                      const isSelf = item.id === user?.id;
                      return (
                        <tr key={item.id}>
                          <td>#{item.id}</td>
                          <td>
                            <div>{item.full_name}</div>
                            <div className="muted">{item.email}</div>
                          </td>
                          <td>
                            <select
                              aria-label={`Роль для ${item.email}`}
                              className="inline-select"
                              disabled={isSelf}
                              value={item.role}
                              onChange={(e) =>
                                handleUpdateUser(
                                  item,
                                  { role: e.target.value as Role },
                                  "Роль пользователя обновлена.",
                                )
                              }
                            >
                              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            {item.is_active ? (
                              <span className="badge badge-status-resolved">Активен</span>
                            ) : (
                              <span className="badge badge-status-closed">Отключён</span>
                            )}
                          </td>
                          <td>
                            <div className="actions-row">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleResetPassword(item)}
                              >
                                Пароль
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isSelf}
                                onClick={() =>
                                  handleUpdateUser(
                                    item,
                                    { is_active: !item.is_active },
                                    item.is_active
                                      ? "Учётная запись отключена."
                                      : "Учётная запись включена.",
                                  )
                                }
                              >
                                {item.is_active ? "Отключить" : "Включить"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="pagination">
                  <span className="muted">
                    Всего: {usersData.count} · Страница {usersData.page} из {totalUserPages}
                  </span>
                  <div className="actions-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={usersPage <= 1}
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                    >
                      Назад
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={usersPage >= totalUserPages}
                      onClick={() => setUsersPage((p) => Math.min(totalUserPages, p + 1))}
                    >
                      Вперёд
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Новая категория</h2>
            <form onSubmit={handleCreateCategory} className="grid-2">
              <div className="field">
                <label htmlFor="cat-slug">Slug (латиница, неизменяем)</label>
                <input
                  id="cat-slug"
                  type="text"
                  required
                  pattern="^[a-z0-9_-]{2,40}$"
                  placeholder="printers"
                  value={newCatSlug}
                  onChange={(e) => setNewCatSlug(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="cat-title">Название</label>
                <input
                  id="cat-title"
                  type="text"
                  required
                  placeholder="Принтеры и МФУ"
                  value={newCatTitle}
                  onChange={(e) => setNewCatTitle(e.target.value)}
                />
              </div>
              <div>
                <button type="submit" className="btn btn-primary">
                  Добавить категорию
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Справочник категорий</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Slug</th>
                  <th>Название</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>#{cat.id}</td>
                    <td>
                      <code>{cat.slug}</code>
                    </td>
                    <td>{cat.title}</td>
                    <td>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRenameCategory(cat)}
                        >
                          Переименовать
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteCategory(cat)}
                        >
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
