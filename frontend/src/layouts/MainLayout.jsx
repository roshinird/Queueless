
import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  Ticket,
  LogOut,
  Bell,
  BellRing,
} from "lucide-react";

import {
  getNotificationPermission,
  requestNotificationPermission,
} from "../services/notificationService";

import "./MainLayout.css";

function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState(
    getNotificationPermission()
  );
  const [notificationLoading, setNotificationLoading] = useState(false);

  const navigate = useNavigate();

  const token =
    localStorage.getItem("token") ||
    sessionStorage.getItem("token");

  const storedUser =
    localStorage.getItem("user") ||
    sessionStorage.getItem("user");

  let user = null;

  try {
    user = storedUser ? JSON.parse(storedUser) : null;
  } catch {
    user = null;
  }

  const isLoggedIn = Boolean(token && user);

  const navLinks = [
    { name: "Home", path: "/" },
    { name: "Features", path: "/features" },
    { name: "About", path: "/about" },
  ];

  const linkStyle = ({ isActive }) =>
    `text-sm font-semibold transition-colors ${
      isActive
        ? "text-green-600"
        : "text-gray-600 hover:text-green-600"
    }`;

  const handleEnableNotifications = async () => {
    try {
      setNotificationLoading(true);

      const permission = await requestNotificationPermission();

      setNotificationPermission(permission);

      if (permission === "granted") {
        new Notification("QueueLess Notifications Enabled!", {
          body: "You will now receive browser notifications about your queue.",
        });
      }
    } catch (error) {
      console.error("Notification permission error:", error);
    } finally {
      setNotificationLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    setMenuOpen(false);

    navigate("/login", {
      replace: true,
      state: {
        message: "You have been logged out successfully.",
      },
    });
  };

  const NotificationButton = () => {
    if (!isLoggedIn) return null;

    if (notificationPermission === "unsupported") {
      return (
        <span className="text-xs text-gray-500">
          Notifications unsupported
        </span>
      );
    }

    if (notificationPermission === "granted") {
      return (
        <span className="inline-flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">
          <BellRing size={17} />
          Notifications Enabled
        </span>
      );
    }

    if (notificationPermission === "denied") {
      return (
        <span className="text-xs text-red-600">
          Allow notifications in browser settings
        </span>
      );
    }

    return (
      <button
        onClick={handleEnableNotifications}
        disabled={notificationLoading}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700 transition hover:bg-green-100 disabled:opacity-50"
      >
        <Bell size={17} />
        {notificationLoading
          ? "Enabling..."
          : "Enable Notifications"}
      </button>
    );
  };

  return (
    <div className="page-background">
      <div className="page-frame">

        {/* Navigation */}
        <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/95 backdrop-blur-md">
          <nav className="flex w-full items-center justify-between px-6 py-5 lg:px-12">

            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-600 text-white">
                <Ticket size={22} />
              </div>

              <span className="text-2xl font-extrabold text-gray-900">
                Queue<span className="text-green-600">less</span>
              </span>
            </Link>

            <div className="hidden items-center gap-9 md:flex">
              {!isLoggedIn &&
                navLinks.map((link) => (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    className={linkStyle}
                  >
                    {link.name}
                  </NavLink>
                ))}
            </div>

            {/* Desktop actions */}
            <div className="hidden items-center gap-3 md:flex">
              <NotificationButton />

              {isLoggedIn ? (
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                >
                  <LogOut size={17} />
                  Logout
                </button>
              ) : (
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `rounded-xl px-6 py-3 text-sm font-semibold text-white transition ${
                      isActive
                        ? "bg-green-700"
                        : "bg-green-600 hover:bg-green-700"
                    }`
                  }
                >
                  Login
                </NavLink>
              )}
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg p-2 text-gray-700 md:hidden"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X size={25} /> : <Menu size={25} />}
            </button>
          </nav>

          {/* Mobile menu */}
          {menuOpen && (
            <div className="border-t border-gray-100 bg-white px-6 py-6 md:hidden">
              <div className="flex flex-col gap-6">

                {!isLoggedIn &&
                  navLinks.map((link) => (
                    <NavLink
                      key={link.path}
                      to={link.path}
                      end={link.path === "/"}
                      onClick={() => setMenuOpen(false)}
                      className={linkStyle}
                    >
                      {link.name}
                    </NavLink>
                  ))}

                <NotificationButton />

                {isLoggedIn ? (
                  <button
                    onClick={handleLogout}
                    className="flex items-center justify-center gap-2 rounded-xl bg-red-50 px-6 py-3 font-semibold text-red-600 hover:bg-red-100"
                  >
                    <LogOut size={18} />
                    Logout
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl bg-green-600 px-6 py-3 text-center font-semibold text-white hover:bg-green-700"
                  >
                    Login
                  </Link>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Page Content */}
        <main className="page-content">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="site-footer">
          <Link to="/" className="text-sm font-bold text-gray-900">
            Queue<span className="text-green-600">less</span>
          </Link>

          <p className="text-[10px] text-gray-400">
            © {new Date().getFullYear()} Queueless. All rights reserved.
          </p>

          <Link
            to="/about"
            className="text-[10px] text-gray-500 hover:text-green-600"
          >
            About Us
          </Link>
        </footer>

      </div>
    </div>
  );
}

export default MainLayout;
