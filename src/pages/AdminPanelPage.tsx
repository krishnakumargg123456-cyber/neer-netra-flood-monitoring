import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { ModuleHeader, RoleGate, RiskLabel } from '../components/ui/Shared';
import type { UserRole, RiskLevel } from '../types';

export const AdminPanelPage: React.FC = () => {
  const {
    users,
    basins,
    logs,
    alerts,
    sosRequests,
    communityReports,
    updateUserRole,
    toggleUserStatus,
    updateBasinRisk,
    resetDemoData,
  } = usePlatform();

  const [tab, setTab] = useState<'users' | 'basins' | 'logs'>('users');

  return (
    <div className="space-y-6">
      <ModuleHeader
        index="15"
        title="Admin Panel"
        statusText="Centralized Platform Administration · Role-Gated"
        subtitle="Manage citizen, responder, and authority accounts, adjust basin risk tiers for drills, inspect system activity logs, and reset demonstration data."
        action={
          <button
            type="button"
            onClick={resetDemoData}
            className="px-4 py-2 text-xs font-medium bg-white border border-[#DCDAD0] text-[#173B2D] rounded-md hover:bg-[#EFECE2] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        }
      />

      <RoleGate allowedRoles={['Admin']} featureName="Administration Panel">
        {/* Platform Counters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DCDAD0] rounded-lg p-5">
            <div className="text-xs text-[#525E55]">Registered Accounts</div>
            <div className="mt-1 font-display text-3xl font-semibold text-[#173B2D] tabular-nums">{users.length}</div>
          </div>
          <div className="bg-white border border-[#DCDAD0] rounded-lg p-5">
            <div className="text-xs text-[#525E55]">Monitored Basins</div>
            <div className="mt-1 font-display text-3xl font-semibold text-[#173B2D] tabular-nums">{basins.length}</div>
          </div>
          <div className="bg-white border border-[#DCDAD0] rounded-lg p-5">
            <div className="text-xs text-[#525E55]">Alerts / SOS Records</div>
            <div className="mt-1 font-display text-3xl font-semibold text-[#173B2D] tabular-nums">
              {alerts.length} / {sosRequests.length}
            </div>
          </div>
          <div className="bg-white border border-[#DCDAD0] rounded-lg p-5">
            <div className="text-xs text-[#525E55]">Community Posts</div>
            <div className="mt-1 font-display text-3xl font-semibold text-[#173B2D] tabular-nums">
              {communityReports.length}
            </div>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-1 p-1 bg-[#EFECE2] rounded-md w-fit">
          {[
            { id: 'users', label: 'User & Role Management' },
            { id: 'basins', label: 'Flood Locations' },
            { id: 'logs', label: 'Activity Logs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'users' | 'basins' | 'logs')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                tab === t.id ? 'bg-white text-[#173B2D] shadow-sm' : 'text-[#525E55] hover:text-[#173B2D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'users' && (
          <div className="bg-white border border-[#DCDAD0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#DCDAD0] text-xs font-semibold text-[#525E55]">
                    <th className="py-3 px-5">User</th>
                    <th className="py-3 px-5">Region</th>
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE1]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-[#1C241E]">{u.name}</div>
                        <div className="text-xs text-[#525E55]">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#525E55]">{u.region}</td>
                      <td className="py-3.5 px-5">
                        <select
                          value={u.role}
                          onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                          className="px-2.5 py-1 text-xs bg-[#F8F7F2] border border-[#DCDAD0] rounded"
                        >
                          <option value="Citizen">Citizen</option>
                          <option value="Responder">Responder</option>
                          <option value="Authority">Authority</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-5 text-xs font-medium">
                        <span className={u.status === 'Active' ? 'text-[#166534]' : 'text-[#991B1B]'}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u.id)}
                          className="text-xs font-medium text-[#173B2D] hover:underline cursor-pointer"
                        >
                          {u.status === 'Active' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'basins' && (
          <div className="bg-white border border-[#DCDAD0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#DCDAD0] text-xs font-semibold text-[#525E55]">
                    <th className="py-3 px-5">Basin</th>
                    <th className="py-3 px-5">State</th>
                    <th className="py-3 px-5">Current Risk</th>
                    <th className="py-3 px-5">Drill Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE1]">
                  {basins.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-5 font-medium text-[#173B2D]">{b.name}</td>
                      <td className="py-3 px-5 text-xs text-[#525E55]">{b.state}</td>
                      <td className="py-3 px-5 text-xs">
                        <RiskLabel level={b.riskLevel} />
                      </td>
                      <td className="py-3 px-5">
                        <select
                          value={b.riskLevel}
                          onChange={(e) => updateBasinRisk(b.id, e.target.value as RiskLevel)}
                          className="px-2.5 py-1 text-xs bg-[#F8F7F2] border border-[#DCDAD0] rounded"
                        >
                          <option value="High">High Risk</option>
                          <option value="Moderate">Moderate Risk</option>
                          <option value="Low">Low Risk</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div className="bg-white border border-[#DCDAD0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8F7F2] border-b border-[#DCDAD0] font-semibold text-[#525E55]">
                    <th className="py-3 px-5">Time</th>
                    <th className="py-3 px-5">Actor</th>
                    <th className="py-3 px-5">Module</th>
                    <th className="py-3 px-5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE1]">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-5 font-mono tabular-nums text-[#525E55] whitespace-nowrap">{log.timestamp}</td>
                      <td className="py-3 px-5 font-medium text-[#1C241E] whitespace-nowrap">{log.actor} ({log.role})</td>
                      <td className="py-3 px-5 text-[#5E7361] whitespace-nowrap">{log.module}</td>
                      <td className="py-3 px-5 text-[#1C241E]">{log.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </RoleGate>
    </div>
  );
};
