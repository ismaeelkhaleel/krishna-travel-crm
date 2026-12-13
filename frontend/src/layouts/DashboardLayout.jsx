import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  Search,
  Building2,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  Plane,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/bookings/new', label: 'Add New Booking', icon: PlusCircle },
    { to: '/bookings/search', label: 'Search Bookings', icon: Search },
    { to: '/agencies', label: 'Agencies', icon: Building2 },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/employees', label: 'Employees', icon: Users }]
      : []),
  ];

  useEffect(() => {
    function handleClickOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setSidebarOpen(false);
    await logout();
    navigate('/login');
  };

  const handleOpenSettings = () => {
    setUserMenuOpen(false);
    setSidebarOpen(false);
    navigate('/settings');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-100">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Plane className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-wide text-white">KRISHNA TRAVELS</div>
            <div className="text-[11px] text-slate-400">Flight Booking CRM</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom User Menu */}
      <div className="relative border-t border-slate-800 p-4 shrink-0" ref={userMenuRef}>
        {userMenuOpen && (
          <div className="absolute bottom-full left-4 right-4 mb-2 rounded-xl border border-slate-700 bg-slate-800 py-1.5 shadow-xl z-30">
            <button
              type="button"
              onClick={handleOpenSettings}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              Settings
            </button>
            <div className="my-1 border-t border-slate-700" />
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-sm font-medium text-red-400 hover:bg-slate-700 hover:text-red-300 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setUserMenuOpen((prev) => !prev)}
          className="w-full rounded-lg bg-slate-800/80 hover:bg-slate-800 px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2"
        >
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-white truncate">{user?.name}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-400 truncate">@{user?.username}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                  user?.role === 'ADMIN'
                    ? 'bg-blue-600/30 text-blue-300'
                    : 'bg-emerald-600/30 text-emerald-300'
                }`}
              >
                {user?.role}
              </span>
            </div>
          </div>
          <ChevronUp
            className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
              userMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Static Fixed Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-full h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Mobile/Tablet Drawer Trigger (no top bar) */}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden fixed top-3.5 left-4 z-30 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white/95 p-2 text-slate-700 shadow-sm backdrop-blur hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <main className="flex-1 px-4 pb-6 pt-16 sm:px-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
