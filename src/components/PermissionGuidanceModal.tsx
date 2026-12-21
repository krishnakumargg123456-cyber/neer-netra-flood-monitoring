import React from 'react';
import { X, ShieldAlert, Info } from 'lucide-react';
import type { PermissionGuidanceSpec } from '../data/backgroundMonitorData';

interface PermissionGuidanceModalProps {
  spec: PermissionGuidanceSpec | null;
  onClose: () => void;
}

export const PermissionGuidanceModal: React.FC<PermissionGuidanceModalProps> = ({
  spec,
  onClose,
}) => {
  if (!spec) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101915]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-guidance-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAFAF7] dark:bg-[#101915] border border-[#E7E8E1] dark:border-[#24362D] rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E7E8E1] dark:border-[#24362D] flex items-center justify-between gap-4 bg-white dark:bg-[#16221C]">
          <div>
            <div className="text-[11px] font-medium text-[#525B54] dark:text-[#A8B9A0]">
              Android Companion Specification · Pending Native Integration
            </div>
            <h2
              id="permission-guidance-title"
              className="font-display text-xl font-semibold text-[#183D32] dark:text-[#EEF2EE] mt-0.5"
            >
              {spec.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close permission guidance"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#525B54] dark:text-[#C5D1C7] hover:bg-[#F0EDE5] dark:hover:bg-[#1F3128] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#242824] dark:text-[#C5D1C7]">
          <p className="leading-relaxed">{spec.shortPurpose}</p>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Android Version Compatibility &amp; Permissions
            </div>
            <p className="text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              {spec.androidVersionNote}
            </p>
            <div className="pt-1 space-y-1 font-mono text-[11.5px] text-[#183D32] dark:text-[#A8B9A0]">
              {spec.requiredPermissions.map((perm) => (
                <div key={perm} className="px-3 py-1.5 rounded-md bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D]">
                  {perm}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Intended User Settings Path (Native Android)
            </div>
            <div className="px-3 py-2 rounded-md bg-white dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] font-mono text-xs text-[#242824] dark:text-[#EEF2EE]">
              {spec.settingsPath}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#183D32] dark:text-[#EEF2EE]">
              Proposed Implementation Steps
            </div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-[#525B54] dark:text-[#C5D1C7] leading-relaxed">
              {spec.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="p-3.5 rounded-lg bg-[#FFFBEB] dark:bg-[#2A2211] border border-[#FDE68A] dark:border-[#5C491D] flex items-start gap-2.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{spec.complianceNote}</p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#F0EDE5] dark:bg-[#16221C] border border-[#E7E8E1] dark:border-[#24362D] flex items-start gap-2.5 text-xs text-[#525B54] dark:text-[#C5D1C7]">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#183D32] dark:text-[#A8B9A0]" />
            <p className="leading-relaxed">
              <strong className="text-[#183D32] dark:text-[#EEF2EE]">Current Web Browser Reality:</strong>{' '}
              {spec.webReality}
            </p>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E7E8E1] dark:border-[#24362D] bg-white dark:bg-[#16221C] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#183D32] text-[#FAFAF7] hover:bg-[#244B3B] transition-colors cursor-pointer"
          >
            Close Guidance
          </button>
        </div>
      </div>
    </div>
  );
};
