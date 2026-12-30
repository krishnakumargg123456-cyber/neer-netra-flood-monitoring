import React, { useState } from 'react';
import { ShieldAlert, Waves, Lock } from 'lucide-react';
import type { RiskLevel, AlertCategory, UserRole, RescueStatus } from '../../types';
import { usePlatform } from '../../context/PlatformContext';

export const RISK_COLORS: Record<RiskLevel, { text: string; hex: string; softBg: string; border: string; label: string }> = {
  High: {
    text: 'text-[#991B1B] dark:text-[#FCA5A5]',
    hex: '#B91C1C',
    softBg: 'bg-[#FEF2F2] dark:bg-[#3A1919]',
    border: 'border-[#FECACA] dark:border-[#7F1D1D]',
    label: 'High Risk',
  },
  Moderate: {
    text: 'text-[#92400E] dark:text-[#FCD34D]',
    hex: '#B45309',
    softBg: 'bg-[#FFFBEB] dark:bg-[#362912]',
    border: 'border-[#FDE68A] dark:border-[#78350F]',
    label: 'Moderate Risk',
  },
  Low: {
    text: 'text-[#166534] dark:text-[#86EFAC]',
    hex: '#166534',
    softBg: 'bg-[#F0FDF4] dark:bg-[#153523]',
    border: 'border-[#BBF7D0] dark:border-[#14532D]',
    label: 'Low Risk',
  },
};

export const ALERT_STYLES: Record<AlertCategory, { text: string; border: string; bg: string }> = {
  Emergency: {
    text: 'text-[#991B1B] dark:text-[#FCA5A5]',
    border: 'border-[#FCA5A5] dark:border-[#7F1D1D]',
    bg: 'bg-[#FEF2F2] dark:bg-[#3A1919]',
  },
  'High Risk': {
    text: 'text-[#9A3412] dark:text-[#FDBA74]',
    border: 'border-[#FDBA74] dark:border-[#7C2D12]',
    bg: 'bg-[#FFF7ED] dark:bg-[#362014]',
  },
  'Moderate Warning': {
    text: 'text-[#92400E] dark:text-[#FCD34D]',
    border: 'border-[#FCD34D] dark:border-[#78350F]',
    bg: 'bg-[#FFFBEB] dark:bg-[#332711]',
  },
  Information: {
    text: 'text-[#1E3A5F] dark:text-[#93C5FD]',
    border: 'border-[#CBD5E1] dark:border-[#1E3A5F]',
    bg: 'bg-[#F8FAFC] dark:bg-[#132233]',
  },
};

export const RESCUE_STATUS_COLOR: Record<RescueStatus, string> = {
  'New Request': 'text-[#991B1B] dark:text-[#FCA5A5]',
  Pending: 'text-[#92400E] dark:text-[#FCD34D]',
  Assigned: 'text-[#1E3A5F] dark:text-[#93C5FD]',
  'Rescue in Progress': 'text-[#9A3412] dark:text-[#FDBA74]',
  Rescued: 'text-[#166534] dark:text-[#86EFAC]',
  Closed: 'text-[#525E55] dark:text-[#9FB0A2]',
};

export const RiskLabel: React.FC<{ level: RiskLevel; className?: string }> = ({ level, className = '' }) => {
  const cfg = RISK_COLORS[level];
  return (
    <span className={`font-medium ${cfg.text} ${className}`}>
      {cfg.label}
    </span>
  );
};

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({ src, alt, className = '', fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#173B2D] via-[#275340] to-[#3F5D4A] text-[#F8F7F2] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Waves className="w-8 h-8 opacity-75 mb-2" />
        <span className="text-sm font-medium text-center">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const PrototypeNote: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <p className={`text-xs text-[#525B54] dark:text-[#A8B9A0] leading-relaxed ${className}`}>
    {text}
  </p>
);

export const ModuleHeader: React.FC<{
  index: string;
  title: string;
  subtitle: string;
  statusText?: string;
  action?: React.ReactNode;
}> = ({ index, title, subtitle, statusText, action }) => (
  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E7E8E1] dark:border-[#24362D]">
    <div className="max-w-3xl">
      <div className="text-xs font-medium text-[#525B54] dark:text-[#A8B9A0] mb-1.5 tabular-nums">
        {index === 'About' ? 'About' : `Module ${index}`}
        {statusText ? (
          <>
            <span className="mx-2 text-[#B8B4A7] dark:text-[#3D5247]" aria-hidden="true">·</span>
            <span>{statusText}</span>
          </>
        ) : null}
      </div>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#183D32] dark:text-[#EEF2EE] tracking-tight">
        {title}
      </h1>
      <p className="mt-2 text-sm sm:text-base text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
        {subtitle}
      </p>
    </div>
    {action && <div className="shrink-0 flex items-center gap-3">{action}</div>}
  </div>
);

interface RoleGateProps {
  allowedRoles: UserRole[];
  featureName: string;
  children: React.ReactNode;
}

export const RoleGate: React.FC<RoleGateProps> = ({ allowedRoles, featureName, children }) => {
  const { role, setRole } = usePlatform();

  if (allowedRoles.includes(role)) {
    return <>{children}</>;
  }

  return (
    <div className="bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto my-8 text-center shadow-xs">
      <div className="w-12 h-12 rounded-full bg-[#F0EDE5] dark:bg-[#1F3128] flex items-center justify-center mx-auto mb-4 text-[#183D32] dark:text-[#A8B9A0]">
        <Lock className="w-5 h-5" />
      </div>
      <h2 className="font-display text-2xl font-semibold text-[#183D32] dark:text-[#EEF2EE]">
        Authorized Access Required
      </h2>
      <p className="mt-2 text-sm text-[#525B54] dark:text-[#C5D1C7] leading-relaxed max-w-lg mx-auto">
        {featureName} is restricted to {allowedRoles.join(', ')} accounts. Your current prototype
        session role is <strong className="text-[#242824] dark:text-[#EEF2EE]">{role}</strong>. Switch to an authorized
        role below to inspect this workspace.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {allowedRoles.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className="px-4 py-2 text-sm font-medium bg-[#183D32] text-[#FAFAF7] rounded-lg hover:bg-[#244B3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to {r}
          </button>
        ))}
      </div>
      <p className="mt-5 text-xs text-[#525B54] dark:text-[#A8B9A0] flex items-center justify-center gap-1.5">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        Prototype Role Simulation – Production requires secure backend authentication.
      </p>
    </div>
  );
};
