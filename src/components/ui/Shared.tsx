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
  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E2DC] dark:border-[#23332B]">
    <div className="max-w-3xl">
      <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#525B54] dark:text-[#98ADA0] mb-1.5 tabular-nums">
        {index === 'About' ? 'Documentation' : `Workspace ${index}`}
        {statusText ? (
          <>
            <span className="mx-2 text-[#B8B8B0] dark:text-[#33463C]" aria-hidden="true">·</span>
            <span className="font-mono normal-case tracking-normal">{statusText}</span>
          </>
        ) : null}
      </div>
      <h1 className="font-display text-3xl sm:text-[38px] font-semibold text-[#1C201D] dark:text-white tracking-[-0.02em] leading-[1.08]">
        {title}
      </h1>
      <p className="mt-2 text-sm sm:text-[15px] text-[#525B54] dark:text-[#A4B5AA] leading-relaxed">
        {subtitle}
      </p>
    </div>
    {action && <div className="shrink-0 flex items-center gap-2.5">{action}</div>}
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
    <div className="bg-white dark:bg-[#141E19] border border-[#E2E2DC] dark:border-[#23332B] rounded-xl p-8 sm:p-10 max-w-2xl mx-auto my-8 text-center">
      <div className="w-11 h-11 rounded-md bg-[#F6F6F2] dark:bg-[#1D2B24] border border-[#E2E2DC] dark:border-[#2A3C33] flex items-center justify-center mx-auto mb-4 text-[#13342A] dark:text-[#8FBFA0]">
        <Lock className="w-5 h-5" />
      </div>
      <h2 className="font-display text-2xl font-semibold text-[#1C201D] dark:text-white">
        Authorized Role Required
      </h2>
      <p className="mt-2 text-sm text-[#525B54] dark:text-[#A4B5AA] leading-relaxed max-w-lg mx-auto">
        {featureName} is restricted to {allowedRoles.join(', ')} accounts. Your active session role is <strong className="text-[#1C201D] dark:text-white">{role}</strong>. Switch to an authorized role below to inspect this workspace.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {allowedRoles.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className="h-9 px-4 text-xs font-medium bg-[#13342A] text-white rounded-md hover:bg-[#0D241D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to {r}
          </button>
        ))}
      </div>
      <p className="mt-5 text-[11px] text-[#6B756D] dark:text-[#84988B] flex items-center justify-center gap-1.5">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        Role-based access enforced server-side with HMAC bearer tokens when connected to the API.
      </p>
    </div>
  );
};
