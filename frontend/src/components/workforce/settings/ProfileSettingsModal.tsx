"use client";

import React, { useState, useEffect } from "react";
import { X, Save, UserCheck } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import { fetchProfileSetting, updateProfileSetting } from "@/lib/api/settings";
import { ProfileSettingDTO } from "@/lib/api/types";
import NumericInput from "@/components/ui/NumericInput";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ProfileSettingsModal({ isOpen, onClose }: ProfileSettingsModalProps) {
  const { themeConfig } = useThemeConfig();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { successMsg, errorMsg, flashSuccess, flashError, clearSuccess, clearError, clear } = useFlashStatus();

  const [profileData, setProfileData] = useState<ProfileSettingDTO>({
    age_restriction: 18,
    national_id_length_restriction: 9,
    nssf_id_length_restriction: 9,
    max_basic_wage_monthly: 5000.0,
    contract_end_pattern: "NORMAL",
    contract_end_day_threshold: 15,
    contract_expiry_alert_days: 15,
  });

  const loadData = React.useCallback(async () => {
    setLoading(true);
    clear();
    try {
      const res = await fetchProfileSetting().catch(() => ({
        age_restriction: 18,
        national_id_length_restriction: 9,
        nssf_id_length_restriction: 9,
        max_basic_wage_monthly: 5000.0,
        contract_end_pattern: "NORMAL" as const,
        contract_end_day_threshold: 15,
        contract_expiry_alert_days: 15,
      }));
      setProfileData(res);
    } catch {
      flashError("Failed to load profile policy settings");
    } finally {
      setLoading(false);
    }
  }, [clear, flashError]);

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadData();
    }
  }, [isOpen, loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    clear();

    try {
      await updateProfileSetting(profileData);
      flashSuccess("Profile policy settings saved successfully!");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save profile policy settings";
      flashError(msg);
    } finally {
      setSaving(false);
    }
  };

  useScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="relative p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent}`}>
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Profile Policy Settings</h2>
              <p className="text-xs text-slate-500">Employee onboarding validation rules & contract parameters</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <StatusToast variant="success" message={successMsg} onDismiss={clearSuccess} />
          <StatusToast variant="error" message={errorMsg} onDismiss={clearError} />
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400 font-mono">Loading profile parameters...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">Minimum Age Restriction (Years)</label>
                <NumericInput
                  value={profileData.age_restriction ?? 18}
                  onChange={(val) => setProfileData((prev) => ({ ...prev, age_restriction: val }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">National ID Length Restriction</label>
                <NumericInput
                  value={profileData.national_id_length_restriction ?? 9}
                  onChange={(val) => setProfileData((prev) => ({ ...prev, national_id_length_restriction: val }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">NSSF ID Length Restriction</label>
                <NumericInput
                  value={profileData.nssf_id_length_restriction ?? 9}
                  onChange={(val) => setProfileData((prev) => ({ ...prev, nssf_id_length_restriction: val }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">Max Basic Wage Monthly ($)</label>
                <NumericInput
                  step="0.01"
                  value={profileData.max_basic_wage_monthly ?? 5000}
                  onChange={(val) => setProfileData((prev) => ({ ...prev, max_basic_wage_monthly: val }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">Contract End Pattern</label>
                <select
                  value={profileData.contract_end_pattern || "NORMAL"}
                  onChange={(e) =>
                    setProfileData((prev) => ({
                      ...prev,
                      contract_end_pattern: e.target.value as ProfileSettingDTO["contract_end_pattern"],
                    }))
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                >
                  <option value="NORMAL">Normal (Exact End Date)</option>
                  <option value="ROUND_DOWN_MONTH_END">Round Down to Month End</option>
                  <option value="DAY_THRESHOLD_SPLIT">Day Threshold Split</option>
                </select>
              </div>

              {profileData.contract_end_pattern === "DAY_THRESHOLD_SPLIT" && (
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">Contract End Day Threshold</label>
                  <NumericInput
                    value={profileData.contract_end_day_threshold ?? 15}
                    onChange={(val) => setProfileData((prev) => ({ ...prev, contract_end_day_threshold: val }))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono uppercase text-slate-500 mb-1">Contract Expiry Alert (Days Before End)</label>
                <NumericInput
                  value={profileData.contract_expiry_alert_days ?? 15}
                  onChange={(val) => setProfileData((prev) => ({ ...prev, contract_expiry_alert_days: val }))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  How many days before a contract&apos;s end date HR should be alerted to review/renew it (e.g. 10 or 15).
                </p>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Saving..." : "Save Parameters"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
