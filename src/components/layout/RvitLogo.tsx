interface RvitLogoProps {
  compact?: boolean;
}

export function RvitLogo({ compact = false }: RvitLogoProps) {
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <div className="w-8 h-8 rounded-lg bg-[#0F2744] text-white flex items-center justify-center shrink-0">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 3L3 7.5L12 12L21 7.5L12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M6 10.5V15.5C6 16.88 8.69 18.5 12 18.5C15.31 18.5 18 16.88 18 15.5V10.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M19.5 13C20.33 13.7 20.8 14.65 20.8 15.7C20.8 16.75 20.33 17.7 19.5 18.4"
            stroke="#60A5FA"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display font-semibold text-sm tracking-tight text-[#0F2744] whitespace-nowrap">
          RVIT VoiceAttend
        </span>
      )}
    </div>
  );
}
