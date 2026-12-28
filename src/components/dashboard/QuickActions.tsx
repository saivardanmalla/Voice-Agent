import { ArrowRight, ClipboardCheck, History, PhoneCall, UserX } from 'lucide-react';
import { PageKey } from '../../types';

interface QuickActionsProps {
  onNavigate: (page: PageKey) => void;
  unnotifiedCount: number;
}

export function QuickActions({ onNavigate, unnotifiedCount }: QuickActionsProps) {
  const actions: {
    title: string;
    description: string;
    target: PageKey;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      title: 'Mark Attendance',
      description: 'Record or edit daily attendance by section before finalization.',
      target: 'attendance',
      icon: ClipboardCheck,
    },
    {
      title: 'View Absent Students',
      description: `${unnotifiedCount} absent student(s) currently unnotified in finalized lists.`,
      target: 'absent',
      icon: UserX,
    },
    {
      title: 'Preview Voice Announcement',
      description: 'Customize template and listen to a local browser preview.',
      target: 'notifications',
      icon: PhoneCall,
    },
    {
      title: 'View Call History',
      description: 'Inspect masked call delivery logs and export CSV reports.',
      target: 'history',
      icon: History,
    },
  ];

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900 font-display">Quick Actions</h3>
        <p className="text-xs text-slate-500 mt-0.5">Common daily administration workflows</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {actions.map(({ title, description, target, icon: Icon }) => (
          <button
            key={target}
            type="button"
            onClick={() => onNavigate(target)}
            className="group text-left p-4 rounded-lg border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/30 transition-colors cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#0F2744] group-hover:bg-blue-100 group-hover:text-blue-700 flex items-center justify-center transition-colors">
                <Icon className="w-4 h-4" />
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{title}</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
