"use client";

import React, { useEffect, useState } from "react";
import { GraduationCap, Loader2, Save, X } from "lucide-react";
import DateInput from "@/components/ui/DateInput";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useUpdateTrainingSessionMutation } from "@/hooks/useTraining";
import { TrainingSessionListItemDTO } from "@/lib/api/types";

interface Props {
  session: TrainingSessionListItemDTO | null;
  onClose: () => void;
}

const inputClass =
  "w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none";

export default function TrainingSessionEditModal({ session, onClose }: Props) {
  const { themeConfig } = useThemeConfig();
  useScrollLock(Boolean(session));

  const updateSession = useUpdateTrainingSessionMutation();

  const [sessionDate, setSessionDate] = useState("");
  const [location, setLocation] = useState("");
  const [trainer, setTrainer] = useState("");
  const [description, setDescription] = useState("");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!session) return;
    setSessionDate(session.session_date);
    setLocation(session.location ?? "");
    setTrainer(session.trainer ?? "");
    setDescription(session.description ?? "");
    setSubmitError("");
  }, [session]);

  if (!session) return null;

  const canSave = Boolean(sessionDate);

  const handleSave = async () => {
    setSubmitError("");
    try {
      await updateSession.mutateAsync({
        id: session.id,
        data: {
          session_date: sessionDate,
          location: location.trim(),
          trainer: trainer.trim(),
          description: description.trim(),
        },
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to update session.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl w-[95vw] sm:w-[520px] max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-2">
            <GraduationCap className={`w-4 h-4 ${themeConfig.textAccent}`} />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Edit Training Session</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {submitError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {submitError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Programme
            </label>
            <input
              type="text"
              value={session.programme?.name ?? "—"}
              disabled
              className={inputClass}
            />
            <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
              Programme cannot be changed after a session is created.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Session date *
            </label>
            <DateInput
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Training room A"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Trainer / Instructor
            </label>
            <input
              type="text"
              value={trainer}
              onChange={(e) => setTrainer(e.target.value)}
              placeholder="Name of trainer"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Optional notes about this session"
              className={`${inputClass} resize-none`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || updateSession.isPending}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} disabled:opacity-50`}
          >
            {updateSession.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
