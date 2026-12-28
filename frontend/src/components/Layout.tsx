import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";
import { ROLE_LABELS } from "../types";

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="nav-links">
          <Link to="/" className="brand">
            Первая линия
          </Link>
          {user && (
            <>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                Заявки
              </NavLink>
              <NavLink
                to="/tickets/new"
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                Новая заявка
              </NavLink>
              {user.role === "admin" && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                >
                  Кабинет админа
                </NavLink>
              )}
            </>
          )}
        </div>

        {user && (
          <div className="user-bar">
            <span>{user.full_name}</span>
            <span className={`badge badge-role-${user.role}`}>
              {ROLE_LABELS[user.role]}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              Выйти
            </button>
          </div>
        )}
      </header>

      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
