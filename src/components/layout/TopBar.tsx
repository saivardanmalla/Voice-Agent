import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Calendar, CheckCheck, ChevronDown, Menu, RotateCcw, Search, Settings, User } from 'lucide-react';
import { AppAlert, CallLogRecord, PageKey, Student } from '../../types';
import { formatHeaderDate } from '../../utils/formatters';

interface TopBarProps {
  activePage?: PageKey;
  onOpenMobileMenu: () => void;
  onNavigate: (page: PageKey) => void;
  students: Student[];
  callLogs: CallLogRecord[];
  alerts: AppAlert[];
  onMarkAllAlertsRead: () => void;
  onMarkAlertRead: (id: string) => void;
  onSelectStudentFromSearch: (studentId: string) => void;
  onRequestResetDemo: () => void;
}

const PAGE_HEADINGS: Record<PageKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Welcome, Administrator!',
    subtitle: 'AI-Powered Attendance Notification System',
  },
  upload: {
    title: 'Upload Attendance Excel',
    subtitle: 'Import daily attendance sheets (.csv) and review absent students',
  },
  attendance: {
    title: 'Attendance Data',
    subtitle: 'Record daily attendance, finalize sections, and manage student records',
  },
  absent: {
    title: 'Absent Students',
    subtitle: 'Review finalized absences and prepare voice notification batches',
  },
  call_list: {
    title: 'Calling List',
    subtitle: 'Organize recipients, check duplicate alerts, and send to AI Voice Agent',
  },
  notifications: {
    title: 'AI Voice Agent',
    subtitle: 'Personalize announcements, preview audio locally, and run simulated campaigns',
  },
  campaigns: {
    title: 'Call Campaigns',
    subtitle: 'Approve, monitor, pause, cancel, and audit calling campaigns',
  },
  history: {
    title: 'Call History',
    subtitle: 'Audit simulated call logs with masked guardian numbers and CSV export',
  },
  responses: {
    title: 'Guardian Responses',
    subtitle: 'Track DTMF keypad acknowledgements, unanswered calls, and response analytics',
  },
  reports: {
    title: 'Reports and Analytics',
    subtitle: 'Excel upload, attendance, voice call, and guardian response reports',
  },
  settings: {
    title: 'Settings',
    subtitle: 'College profile, status mappings, policies, and FastAPI backend blueprint',
  },
};

export function TopBar({
  activePage = 'dashboard',
  onOpenMobileMenu,
  onNavigate,
  students,
  callLogs,
  alerts,
  onMarkAllAlertsRead,
  onMarkAlertRead,
  onSelectStudentFromSearch,
  onRequestResetDemo,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = (alerts || []).filter((a) => !a.read).length;
  const heading = PAGE_HEADINGS[activePage] ?? PAGE_HEADINGS.dashboard;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { students: [], calls: [] };
    const matchedStudents = students
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          s.department.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const matchedCalls = callLogs
      .filter(
        (c) =>
          c.studentName.toLowerCase().includes(q) ||
          c.campaignId.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q)
      )
      .slice(0, 4);
    return { students: matchedStudents, calls: matchedCalls };
  }, [searchQuery, students, callLogs]);

  return (
    <header className="bg-transparent px-4 sm:px-6 lg:px-7 pt-4 pb-2">
      <div className="max-w-[1480px] mx-auto flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Mobile Trigger + Welcome / Page Title */}
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden mt-1 p-2 -ml-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-display text-xl sm:text-[23px] font-bold text-[#142642] tracking-tight truncate">
                  {heading.title}
                </h1>
                <span
                  title="Running with simulated calls and synthetic student records"
                  className="shrink-0 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300/80 text-amber-900 text-[10px] font-bold tracking-wider uppercase"
                >
                  DEMO
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-600 truncate">
                {heading.subtitle}
              </p>
            </div>
          </div>

          {/* Right: Pill Search + Bell + AD Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <div ref={searchRef} className="relative hidden md:block w-60 xl:w-72">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search students, calls..."
                aria-label="Global search"
                className="w-full h-10 pl-4 pr-10 text-sm bg-white/95 border border-slate-200/90 rounded-full text-slate-800 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
              <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute right-0 mt-2 w-96 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-40">
                  {searchResults.students.length === 0 && searchResults.calls.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      No matches for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {searchResults.students.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
                            Students
                          </p>
                          {searchResults.students.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                onSelectStudentFromSearch(st.id);
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                              className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 cursor-pointer"
                            >
                              <p className="text-sm font-medium text-slate-900 truncate">{st.name}</p>
                              <p className="text-xs text-slate-500 font-mono truncate">
                                {st.id} · {st.department} {st.year} · Sec {st.section}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.calls.length > 0 && (
                        <div className="p-2">
                          <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
                            Call Records
                          </p>
                          {searchResults.calls.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                onNavigate('history');
                                setSearchOpen(false);
                                setSearchQuery('');
                              }}
                              className="w-full px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 cursor-pointer"
                            >
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {c.studentName}
                              </p>
                              <p className="text-xs text-slate-500 font-mono truncate">
                                {c.campaignId} · {c.status}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative w-10 h-10 rounded-full bg-white border border-slate-200/90 text-slate-700 hover:bg-slate-50 flex items-center justify-center shadow-[0_1px_2px_rgba(15,23,42,0.03)] cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-900 font-display">Alerts</h4>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllAlertsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {alerts.slice(0, 8).map((alert) => (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => {
                          onMarkAlertRead(alert.id);
                          onNavigate(alert.targetPage);
                          setAlertsOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                          alert.read ? 'opacity-75' : 'bg-blue-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">{alert.title}</p>
                          <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                            {alert.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-snug">{alert.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* AD Profile Avatar */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setAlertsOpen(false);
                }}
                aria-label="Open administrator menu"
                className="flex items-center gap-1.5 cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
              >
                <span className="w-10 h-10 rounded-full bg-[#0C2340] text-white font-display text-sm font-semibold flex items-center justify-center shadow-sm">
                  AD
                </span>
                <ChevronDown className="w-4 h-4 text-slate-500 hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-sm font-semibold text-slate-900">Dr. Kavitha Subramanian</p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      dean.academics@demo.rvit.edu.in
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">Administrator · Demo Mode</p>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('settings');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      System Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('attendance');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      Student Directory
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onRequestResetDemo();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                      Reset Demo Data
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right-aligned date row matching screenshot */}
        <div className="flex justify-end items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums pt-0.5">
          <Calendar className="w-3.5 h-3.5 text-[#0C2340]" />
          <span>{formatHeaderDate()}</span>
        </div>
      </div>
    </header>
  );
}
