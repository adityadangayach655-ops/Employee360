import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  MessageCircle,
  User,
  UsersRound,
} from "lucide-react";
import api from "../services/api";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatRelativeTime(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "Recently";

  const difference = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function NotificationIcon({ type }) {
  if (type === "task_assigned") {
    return <ClipboardList size={18} />;
  }

  if (type === "leave_status") {
    return <CheckCircle2 size={18} />;
  }

  if (type === "group_invite" || type === "group_task") {
    return <UsersRound size={18} />;
  }

  if (type === "direct_message") {
    return <MessageCircle size={18} />;
  }

  return <CalendarDays size={18} />;
}

function Navbar({ onMenuClick }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(getStoredUser);
  const [profileImageFailed, setProfileImageFailed] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  const loadNotifications = async () => {
    try {
      const response = await api.get("/notifications?limit=20");
      setNotifications(response.data.notifications || []);
      setUnreadCount(response.data.unreadCount || 0);
    } catch {
      // A notification failure must not break the navigation bar.
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      return undefined;
    }

    let isMounted = true;

    const fetchNotifications = async () => {
      try {
        const response = await api.get("/notifications?limit=20");
        if (!isMounted) return;

        setNotifications(response.data.notifications || []);
        setUnreadCount(response.data.unreadCount || 0);
      } catch {
        // The page can still work if the notification API is unavailable.
      } finally {
        if (isMounted) setLoadingNotifications(false);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const syncUser = () => {
      setUser(getStoredUser());
      setProfileImageFailed(false);
    };
    window.addEventListener("user-profile-updated", syncUser);
    return () => window.removeEventListener("user-profile-updated", syncUser);
  }, []);

  const logout = () => {
    if (!window.confirm("Are you sure you want to logout?")) return;

    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    navigate("/");
  };

  const toggleNotifications = () => {
    setNotificationOpen((current) => {
      const next = !current;
      if (next) loadNotifications();
      return next;
    });
    setProfileOpen(false);
  };

  const markAllAsRead = async () => {
    if (!unreadCount) return;

    try {
      await api.patch("/notifications/read-all");
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, isRead: true })),
      );
      setUnreadCount(0);
    } catch {
      // Keep the current state if the request fails.
    }
  };

  const openNotification = async (notification) => {
    if (!notification.isRead) {
      try {
        await api.patch(`/notifications/${notification._id}/read`);
        setNotifications((current) =>
          current.map((item) =>
            item._id === notification._id ? { ...item, isRead: true } : item,
          ),
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Navigation is still useful even when marking the item read fails.
      }
    }

    setNotificationOpen(false);
    navigate(notification.link || "/dashboard");
  };

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm">
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="shrink-0 rounded-lg bg-slate-900 p-2 text-white shadow-md transition hover:bg-slate-700"
          aria-label="Open menu"
        >
          <Menu size={22} />
        </button>

        <div>
          <h2 className="text-xl font-bold text-slate-800">Company Portal</h2>
          <p className="hidden text-xs text-slate-500 sm:block">Welcome back</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative">
          <button
            onClick={toggleNotifications}
            className="relative rounded-full p-2 text-slate-700 transition hover:bg-slate-100"
            aria-label="Open notifications"
            aria-expanded={notificationOpen}
          >
            <Bell size={22} />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notificationOpen && (
            <div className="absolute right-0 mt-3 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <p className="font-bold text-slate-900">Notifications</p>
                  <p className="text-xs text-slate-500">
                    {unreadCount ? `${unreadCount} unread` : "You are all caught up"}
                  </p>
                </div>
                <button
                  onClick={markAllAsRead}
                  disabled={!unreadCount}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:text-slate-300"
                >
                  Mark all read
                </button>
              </div>

              <div className="max-h-96 overflow-y-auto">
                {loadingNotifications ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">
                    Loading notifications...
                  </p>
                ) : notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification._id}
                      onClick={() => openNotification(notification)}
                      className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition last:border-0 hover:bg-slate-50 ${
                        notification.isRead ? "bg-white" : "bg-blue-50/70"
                      }`}
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                        <NotificationIcon type={notification.type} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">
                          {notification.message}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatRelativeTime(notification.createdAt)}
                        </p>
                      </div>
                      {!notification.isRead && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative hidden md:block">
          <button
            onClick={() => {
              setProfileOpen((current) => !current);
              setNotificationOpen(false);
            }}
            className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-slate-100"
            aria-expanded={profileOpen}
          >
            {user?.profileImage && !profileImageFailed ? (
              <img
                src={user.profileImage}
                alt={`${user.name || "User"} profile`}
                onError={() => setProfileImageFailed(true)}
                className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-sm"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 font-bold text-white">
                {user?.name?.charAt(0)?.toUpperCase() || "A"}
              </div>
            )}
            <div className="text-left">
              <p className="font-bold text-slate-800">{user?.name || "User"}</p>
              <p className="capitalize text-sm text-slate-500">{user?.role || "Employee"}</p>
            </div>
            <ChevronDown size={18} />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate("/profile");
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-slate-100"
              >
                <User size={18} />
                Profile
              </button>
              <button
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-red-600 hover:bg-red-50"
              >
                <LogOut size={18} />
                Logout
              </button>
            </div>
          )}
        </div>

        <button
          onClick={logout}
          className="rounded-lg bg-red-600 p-2 text-white md:hidden"
          aria-label="Logout"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

export default Navbar;
