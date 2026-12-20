import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  House,
  ListChecks,
  NotebookPen,
  Package,
  Settings,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useDerma } from '../../state/DermaContext';
import { Logo } from '../ui/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/routine', label: 'Routine', icon: ListChecks },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/journal', label: 'Journal', icon: NotebookPen },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing },
];

export function AppShell() {
  const { state, stats } = useDerma();
  const name = state.profile.name.trim() || 'Friend';
  const initial = name.charAt(0).toUpperCase() || 'D';
  const { today } = stats;
  const allComplete = today.activeCount > 0 && today.completedRoutines === today.activeCount;

  let todayMessage = `${today.completedSteps} of ${today.totalSteps} steps complete`;
  if (today.totalSteps === 0) {
    const hasActiveAssignments = today.routines.some((info) => info.hasAssigned);
    todayMessage = hasActiveAssignments
      ? 'Rest day · no steps today'
      : state.products.length > 0
        ? 'Add a product to this routine'
        : 'Add your first product';
  } else if (allComplete) {
    todayMessage = 'All rituals complete';
  }

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-top">
          <Link to="/" className="sidebar-logo" aria-label="Derma home">
            <Logo size={34} />
          </Link>
        </div>

        <nav className="sidebar-nav" aria-label="Sections">
          <span className="sidebar-label">Your space</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
              >
                <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-today">
          <div className="sidebar-today-top">
            <span className="sidebar-today-label">Today&apos;s ritual</span>
            <span className="sidebar-today-value">{today.stepPercent}%</span>
          </div>
          <div
            className="progress-bar progress-bar--thin"
            role="progressbar"
            aria-label="Today's routine completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={today.stepPercent}
          >
            <span className="progress-bar-fill" style={{ width: `${today.stepPercent}%` }} />
          </div>
          <Link to="/routine" className="sidebar-today-link">
            <span>{todayMessage}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="sidebar-foot">
          <ThemeToggle variant="switch" />
          <NavLink
            to="/settings"
            className={({ isActive }) => `profile-chip ${isActive ? 'is-active' : ''}`}
          >
            <span className="avatar avatar--sm" aria-hidden="true">
              {initial}
            </span>
            <span className="profile-chip-copy">
              <span className="profile-chip-name">{name}</span>
              <span className="profile-chip-meta">
                Level {stats.level.level} · {stats.level.name}
              </span>
            </span>
            <ChevronRight size={16} className="profile-chip-arrow" aria-hidden="true" />
          </NavLink>
        </div>
      </aside>

      <header className="mobile-header">
        <Link to="/" aria-label="Derma home" className="mobile-logo">
          <Logo size={30} />
        </Link>
        <div className="mobile-header-actions">
          <ThemeToggle variant="icon" />
          <NavLink
            to="/settings"
            className={({ isActive }) => `icon-btn ${isActive ? 'is-active' : ''}`}
            aria-label="Settings"
          >
            <Settings size={18} aria-hidden="true" />
          </NavLink>
        </div>
      </header>

      <div className="app-main">
        <main className="page" id="main-content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-nav-item ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
