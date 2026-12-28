import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  FileSpreadsheet,
  PhoneCall,
  Play,
  Search,
  Users,
  AudioLines,
} from 'lucide-react';
import { PageKey } from '../../types';

interface WorkflowBannerProps {
  onNavigate: (page: PageKey) => void;
}

const STEPS: {
  id: number;
  label: string;
  target: PageKey;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}[] = [
  {
    id: 1,
    label: 'Upload Excel',
    target: 'upload',
    icon: FileSpreadsheet,
    colorClass: 'bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]',
  },
  {
    id: 2,
    label: 'Detect Absent Students',
    target: 'absent',
    icon: Search,
    colorClass: 'bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]',
  },
  {
    id: 3,
    label: 'Prepare Call List',
    target: 'call_list',
    icon: Users,
    colorClass: 'bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]',
  },
  {
    id: 4,
    label: 'Make Voice Calls',
    target: 'notifications',
    icon: PhoneCall,
    colorClass: 'bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]',
  },
  {
    id: 5,
    label: 'Record Responses',
    target: 'history',
    icon: BarChart3,
    colorClass: 'bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.28)]',
  },
  {
    id: 6,
    label: 'View Reports',
    target: 'reports',
    icon: Check,
    colorClass: 'bg-emerald-600 text-white shadow-[0_4px_12px_rgba(5,150,105,0.28)]',
  },
];

export function WorkflowBanner({ onNavigate }: WorkflowBannerProps) {
  return (
    <section
      aria-label="Complete Workflow"
      className="relative overflow-hidden rounded-2xl border border-blue-200/70 bg-gradient-to-r from-[#DCEBFF] via-[#EAF3FF] to-[#F3F8FF] px-5 py-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
    >
      {/* Subtle decorative curve accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-24 -bottom-24 h-48 w-48 rounded-full bg-blue-200/25"
      />

      <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        {/* Title + Steps */}
        <div className="flex flex-col gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <AudioLines className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#0C2340] leading-tight">
                Complete Workflow
              </h2>
              <p className="text-xs text-slate-600">
                From Excel to Reports in Simple Steps
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 sm:gap-3 overflow-x-auto pb-1">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <React.Fragment key={step.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(step.target)}
                    className="group flex flex-col items-center text-center min-w-[78px] max-w-[96px] shrink-0 cursor-pointer focus-visible:outline-none"
                  >
                    <div className="relative">
                      <span
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${step.colorClass}`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-[#0C2340] text-[10px] font-bold flex items-center justify-center border border-slate-200 shadow-xs tabular-nums">
                        {step.id}
                      </span>
                    </div>
                    <span className="mt-2 text-[11.5px] font-semibold text-[#0C2340] leading-tight group-hover:text-blue-700 transition-colors">
                      {step.label}
                    </span>
                  </button>

                  {idx < STEPS.length - 1 && (
                    <ArrowRight
                      className="w-4 h-4 text-[#0C2340]/55 shrink-0 mt-3.5"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Right Primary Action Button */}
        <div className="shrink-0 xl:pl-4">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-[#0F2C59] to-[#1D4ED8] hover:from-[#0C2340] hover:to-[#1E40AF] text-white text-sm font-semibold shadow-[0_6px_16px_rgba(29,78,216,0.28)] transition-all duration-150 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Upload Attendance Excel</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
