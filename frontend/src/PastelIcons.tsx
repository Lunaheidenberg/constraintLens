export interface PastelIconProps {
  size?: number;
  className?: string;
}

export function SetupTabIcon({ size = 18, className = "workspace-tab-icon" }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
        fill="var(--tab-icon-setup-fill)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="var(--tab-icon-hole)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" />
    </svg>
  );
}

export function PlanningTabIcon({ size = 18, className = "workspace-tab-icon" }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="var(--tab-icon-plan-body)" />
      <path d="M3 7.5A3 3 0 0 1 6 4.5h12a3 3 0 0 1 3 3V9.5H3V7.5Z" fill="var(--tab-icon-plan-head)" />
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M3 9.5h18M8 2.75v3.25M16 2.75v3.25" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="6" y="12" width="7.5" height="2.6" rx="1.1" fill="var(--tab-icon-plan-bar1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.35" />
      <rect x="10.5" y="16" width="7.5" height="2.6" rx="1.1" fill="var(--tab-icon-plan-bar2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.35" />
    </svg>
  );
}

export function ProgressTabIcon({ size = 18, className = "workspace-tab-icon" }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.5" y="13" width="4.5" height="8" rx="1.5" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinejoin="round" />
      <rect x="9.75" y="8.5" width="4.5" height="12.5" rx="1.5" fill="var(--tab-icon-prog-2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinejoin="round" />
      <rect x="16" y="4" width="4.5" height="17" rx="1.5" fill="var(--tab-icon-prog-3)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}

export function QuickStartIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M11 3l1.75 4.75L17.5 9.5l-4.75 1.75L11 16l-1.75-4.75L4.5 9.5l4.75-1.75L11 3Z"
        fill="var(--tab-icon-prog-2)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M18 14.5l.85 2.15 2.15.85-2.15.85L18 20.5l-.85-2.15L15 17.5l2.15-.85L18 14.5Z"
        fill="var(--tab-icon-setup-fill)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SetupHubIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 16.5L12 20.5l8-4"
        fill="var(--tab-icon-prog-1)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 12L12 16l8-4"
        fill="var(--tab-icon-plan-head)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 3.5L4 7.5l8 4 8-4-8-4Z"
        fill="var(--tab-icon-setup-fill)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CalendarSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="var(--tab-icon-plan-body)" />
      <path d="M3 7.5A3 3 0 0 1 6 4.5h12a3 3 0 0 1 3 3V9.5H3V7.5Z" fill="var(--tab-icon-plan-head)" />
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M3 9.5h18M8 2.75v3.25M16 2.75v3.25" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="6.5" y="12" width="4" height="3" rx="0.9" fill="var(--tab-icon-prog-2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.3" />
      <rect x="13.5" y="12" width="4" height="3" rx="0.9" fill="var(--tab-icon-setup-fill)" stroke="var(--tab-icon-stroke)" strokeWidth="1.3" />
      <rect x="6.5" y="16.5" width="4" height="2.4" rx="0.8" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.2" />
      <rect x="13.5" y="16.5" width="4" height="2.4" rx="0.8" fill="var(--tab-icon-prog-3)" stroke="var(--tab-icon-stroke)" strokeWidth="1.2" />
    </svg>
  );
}

export function TasksSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.5" y="5" width="5" height="5" rx="1.4" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" />
      <path d="M4.8 7.6l1 1 1.7-1.9" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="11" y="6" width="9.5" height="3" rx="1.2" fill="var(--tab-icon-setup-fill)" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" />
      <rect x="3.5" y="14" width="5" height="5" rx="1.4" fill="var(--tab-icon-prog-2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" />
      <path d="M4.8 16.6l1 1 1.7-1.9" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="11" y="15" width="9.5" height="3" rx="1.2" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" />
    </svg>
  );
}

export function GanttSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M4 4v16h16" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="6.5" y="5.5" width="8.5" height="3.2" rx="1.2" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" />
      <rect x="10.5" y="10.5" width="8" height="3.2" rx="1.2" fill="var(--tab-icon-plan-bar1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" />
      <rect x="8" y="15.5" width="11" height="3.2" rx="1.2" fill="var(--tab-icon-prog-3)" stroke="var(--tab-icon-stroke)" strokeWidth="1.5" />
    </svg>
  );
}

export function KanbanSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3" y="4.5" width="5" height="15" rx="1.5" fill="var(--tab-icon-setup-fill)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
      <rect x="9.5" y="4.5" width="5" height="10.5" rx="1.5" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
      <rect x="16" y="4.5" width="5" height="13" rx="1.5" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
    </svg>
  );
}

export function MembersSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="9.25" cy="8.5" r="3.25" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
      <path d="M3.5 19.5c0-3 2.5-5 5.75-5s5.75 2 5.75 5" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16.25" cy="9.25" r="2.5" fill="var(--tab-icon-setup-fill)" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" />
      <path d="M16.25 14.75c2.4 0 4.25 1.4 4.25 4.25" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ReportSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="5" y="4.5" width="14" height="16.5" rx="2.5" fill="var(--tab-icon-prog-2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" />
      <rect x="8.5" y="2.75" width="7" height="3.25" rx="1.2" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" />
      <path d="M8.5 11.5h7M8.5 15.5h5" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function HelpSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" />
      <path
        d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.6-2.4 2.1-2.4 3.4"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="12" cy="17" r="1" fill="var(--tab-icon-stroke)" />
    </svg>
  );
}

export function CompassTourIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9" fill="var(--tab-icon-prog-2)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" />
      <polygon
        points="15.75,8.25 13.7,13.7 8.25,15.75 10.3,10.3"
        fill="var(--tab-icon-prog-3)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NewProjectIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M6.5 3.5h7.5L18.5 8v12.5a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 20.5V5a1.5 1.5 0 0 1 1.5-1.5Z"
        fill="var(--tab-icon-prog-1)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M14 3.5V8h4.5M12 11.5v5M9.5 14h5" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CompareSectionIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect x="3.5" y="5" width="7.5" height="6" rx="1.5" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
      <rect x="13" y="13" width="7.5" height="6" rx="1.5" fill="var(--tab-icon-prog-1)" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" />
      <path d="M14 8h4.5v3M10 16H5.5v-3" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AssistantMessageIcon({ size = 18, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 3V7a1.5 1.5 0 0 1 1.5-1.5Z"
        fill="var(--tab-icon-setup-fill)"
        stroke="var(--tab-icon-stroke)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M8.5 10h7M8.5 13.5h4.5" stroke="var(--tab-icon-stroke)" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function LensFocusIcon({ size = 16, className }: PastelIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="8.5" fill="var(--tab-icon-setup-fill)" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="4" fill="var(--tab-icon-plan-head)" stroke="var(--tab-icon-stroke)" strokeWidth="1.6" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="var(--tab-icon-stroke)" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.4" fill="var(--tab-icon-stroke)" />
    </svg>
  );
}
