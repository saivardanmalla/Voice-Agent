import React from 'react';
import {
  BarChart3,
  CalendarDays,
  CloudUpload,
  History,
  Home,
  ListChecks,
  Megaphone,
  MessageSquare,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { PageKey } from '../../types';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingAbsentCount: number;
}

const NAV_ITEMS: {
  key: PageKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: 'Dashboard', icon: Home },
  { key: 'upload', label: 'Upload Excel', icon: CloudUpload },
  { key: 'attendance', label: 'Attendance Data', icon: CalendarDays },
  { key: 'absent', label: 'Absent Students', icon: Users },
  { key: 'call_list', label: 'Calling List', icon: ListChecks },
  { key: 'notifications', label: 'AI Voice Agent', icon: Mic },
  { key: 'campaigns', label: 'Call Campaigns', icon: Megaphone },
  { key: 'history', label: 'Call History', icon: History },
  { key: 'responses', label: 'Guardian Responses', icon: MessageSquare },
  { key: 'reports', label: 'Reports and Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  pendingAbsentCount,
}: SidebarProps) {
  const renderNavContent = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;

    return (
      <div className="flex flex-col h-full bg-[#142642] text-slate-200 select-none overflow-hidden">
        {/* Top RVIT Crest & Wordmark */}
        <div
          className={`pt-6 pb-5 px-4 flex flex-col items-center relative shrink-0 ${
            isCollapsed ? 'pt-4 pb-4 px-2' : ''
          }`}
        >
          {!isMobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="absolute top-3 right-3 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Institutional Book & Torch Emblem */}
          <div className={`${isCollapsed ? 'mt-5' : ''} flex flex-col items-center text-center`}>
            <svg
              width={isCollapsed ? '32' : '44'}
              height={isCollapsed ? '32' : '44'}
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
            >
              {/* Torch flame */}
              <path
                d="M24 5C21.5 9 19 11.8 19 15C19 17.8 21.2 20 24 20C26.8 20 29 17.8 29 15C29 11.8 26.5 9 24 5Z"
                fill="#F59E0B"
              />
              <path
                d="M24 9.5C22.8 11.5 21.8 13.1 21.8 14.8C21.8 16.2 22.8 17.3 24 17.3C25.2 17.3 26.2 16.2 26.2 14.8C26.2 13.1 25.2 11.5 24 9.5Z"
                fill="#FDE68A"
              />
              {/* Open book */}
              <path
                d="M24 25C19.5 22.5 13 21.5 8 22.5V35.5C13 34.5 19.5 35.5 24 38C28.5 35.5 35 34.5 40 35.5V22.5C35 21.5 28.5 22.5 24 25Z"
                fill="#1D4ED8"
                stroke="#93C5FD"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M24 25V38" stroke="#DBEAFE" strokeWidth="1.6" />
              <path
                d="M11 26.5C14.8 25.8 18.8 26.5 21.5 28"
                stroke="#DBEAFE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M37 26.5C33.2 25.8 29.2 26.5 26.5 28"
                stroke="#DBEAFE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
            {!isCollapsed && (
              <>
                <span className="mt-1.5 font-display text-2xl font-bold tracking-wider text-white leading-none">
                  RVIT
                </span>
                <span className="mt-1 text-xs font-medium text-blue-200/90 tracking-wide">
                  AI Voice Agent
                </span>
              </>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          className="flex-1 overflow-y-auto px-2.5 space-y-1 pb-3"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = activePage === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onNavigate(key);
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isCollapsed ? label : undefined}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-[13.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  isCollapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-[#1D4ED8]/85 text-white shadow-[0_2px_8px_rgba(29,78,216,0.35)]'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-[17px] h-[17px] shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="truncate flex-1 text-left">{label}</span>
                    {key === 'absent' && pendingAbsentCount > 0 && (
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          active ? 'text-blue-100' : 'text-red-300'
                        }`}
                      >
                        {pendingAbsentCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Architectural Campus Panel & Motto */}
        {!isCollapsed && (
          <div className="shrink-0 mt-auto">
            <div className="relative h-28 w-full overflow-hidden">
              <svg
                viewBox="0 0 260 120"
                className="w-full h-full object-cover"
                preserveAspectRatio="xMidYMax slice"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0B1E38" stopOpacity="0.95" />
                    <stop offset="45%" stopColor="#1E3A5F" stopOpacity="0.7" />
                    <stop offset="100%" stopColor="#3B6998" stopOpacity="0.55" />
                  </linearGradient>
                </defs>
                <rect width="260" height="120" fill="url(#skyGrad)" />
                {/* Stylized RVIT Academic Building Facade */}
                <path d="M10 120 L65 44 L165 36 L220 50 L255 120 Z" fill="#173355" opacity="0.5" />
                <polygon points="48,120 48,54 148,42 148,120" fill="#CBD5E1" opacity="0.92" />
                <polygon points="148,120 148,42 222,58 222,120" fill="#94A3B8" opacity="0.9" />
                {/* Vertical architectural fins / windows */}
                {[58, 72, 86, 100, 114, 128].map((x) => (
                  <g key={x} opacity="0.8">
                    <rect x={x} y={56} width="9" height="16" fill="#0F2744" />
                    <rect x={x} y={78} width="9" height="16" fill="#0F2744" />
                    <rect x={x} y={100} width="9" height="14" fill="#0F2744" />
                  </g>
                ))}
                {[158, 174, 190, 206].map((x) => (
                  <g key={x} opacity="0.75">
                    <rect x={x} y={62} width="10" height="14" fill="#0B1E38" />
                    <rect x={x} y={82} width="10" height="14" fill="#0B1E38" />
                    <rect x={x} y={102} width="10" height="12" fill="#0B1E38" />
                  </g>
                ))}
                {/* Foreground subtle tree canopy & lawn */}
                <rect x="0" y="112" width="260" height="8" fill="#07162A" />
                <circle cx="32" cy="108" r="14" fill="#14532D" opacity="0.85" />
                <circle cx="236" cy="106" r="16" fill="#14532D" opacity="0.85" />
                <circle cx="218" cy="112" r="11" fill="#166534" opacity="0.85" />
              </svg>
              <div className="absolute inset-0 bg-gradient-to-b from-[#08192E] via-transparent to-[#07162A]/95 pointer-events-none" />
            </div>

            <div className="px-4 py-4 bg-[#07162A] text-center border-t border-white/5">
              <p className="text-[12px] italic text-blue-100/90 leading-snug">
                Smart Attendance.
                <br />
                Better Communication.
              </p>
              <p className="mt-2.5 font-display text-lg font-bold tracking-[0.14em] text-white">
                RVIT
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[68px]' : 'w-[228px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[248px] max-w-[85vw] h-full shadow-2xl z-10">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
