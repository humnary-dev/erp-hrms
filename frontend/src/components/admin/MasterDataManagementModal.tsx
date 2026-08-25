import React, { useState, useEffect } from "react";
import { X, Plus, Edit2, Trash2, Layers, Award, Briefcase, GripVertical } from "lucide-react";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { useScrollLock } from "@/hooks/useScrollLock";
import NumericInput from "@/components/ui/NumericInput";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useDependencyBlockedDialog } from "@/hooks/useDependencyBlockedDialog";
import {
  fetchPositions,
  createPosition,
  updatePosition,
  deletePosition,
  fetchSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  fetchGrades,
  createGrade,
  updateGrade,
  deleteGrade,
  PositionDTO,
  GradeDTO,
  SkillDTO,
} from "@/lib/api/masterData";

interface MasterDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory?: "positions" | "grades" | "skills";
  initialRecordId?: string | null;
  onSaved: (message: string) => void;
}

export default function MasterDataManagementModal({
  isOpen,
  onClose,
  initialCategory = "positions",
  initialRecordId,
  onSaved,
}: MasterDataModalProps) {
  const { themeConfig } = useThemeConfig();

  const [activeTab, setActiveTab] = useState<"positions" | "grades" | "skills">(initialCategory);
  const [loading, setLoading] = useState(false);
  const { errorMsg, flashError, clearError, clear } = useFlashStatus();
  const confirm = useConfirm();
  const { showDependencyBlocked } = useDependencyBlockedDialog();

  const [positions, setPositions] = useState<PositionDTO[]>([]);
  const [grades, setGrades] = useState<GradeDTO[]>([]);
  const [skills, setSkills] = useState<SkillDTO[]>([]);
  // Rows within each catalog are draggable to set display_order_no — the raw field is never shown
  // as a column/input (see .agents/rules/no_raw_enum_text_in_ui.md); row position communicates it.
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Form states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [otherNameInput, setOtherNameInput] = useState("");
  const [pointInput, setPointInput] = useState<number>(100);
  const [defaultBasicWageInput, setDefaultBasicWageInput] = useState<number>(0);
  const [defaultOvertimeWageInput, setDefaultOvertimeWageInput] = useState<number>(0);
  const [defaultPositionBonusInput, setDefaultPositionBonusInput] = useState<number>(0);
  const [defaultSkillBonusInput, setDefaultSkillBonusInput] = useState<number>(0);
  const [evaluationScoreInput, setEvaluationScoreInput] = useState<number>(0);

  const loadMasterData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [posData, grData, skData] = await Promise.all([
        fetchPositions().catch(() => [
          { id: "pos-1", name: "Senior Sewing Line Technician", other_name: "អ្នកបច្ចេកទេសខ្សែសង្វាក់ដេរ", default_position_bonus: 30.0, evaluation_score_standard: 85.0 },
          { id: "pos-2", name: "Fabric Laser Cutting Specialist", other_name: "អ្នកជំនាញកាត់ឡាស៊ែរសំពត់", default_position_bonus: 40.0, evaluation_score_standard: 90.0 },
          { id: "pos-3", name: "Garment Quality Inspector", other_name: "អ្នកត្រួតពិនិត្យគុណភាពសម្លៀកបំពាក់", default_position_bonus: 25.0, evaluation_score_standard: 80.0 },
        ]),
        fetchGrades().catch(() => [
          { id: "grade-L1", name: "L1 — Entry Apprentice", other_name: "កម្រិត L1", point: 100, default_basic_wage_monthly: 200.0, default_overtime_basic_wage_monthly: 1.5 },
          { id: "grade-L2", name: "L2 — Junior Operator", other_name: "កម្រិត L2", point: 200, default_basic_wage_monthly: 280.0, default_overtime_basic_wage_monthly: 1.8 },
          { id: "grade-L5", name: "L5 — Master Specialist", other_name: "កម្រិត L5", point: 500, default_basic_wage_monthly: 450.0, default_overtime_basic_wage_monthly: 3.0 },
        ]),
        fetchSkills().catch(() => [
          { id: "sk-1", name: "Automated Laser Cutting", other_name: "ការកាត់ឡាស៊ែរស្វ័យប្រវត្តិ", default_skill_bonus: 25.0 },
          { id: "sk-2", name: "Heavy Sewing Machine Operation", other_name: "ការប្រតិបត្តិការម៉ាស៊ីនដេរធ្ងន់", default_skill_bonus: 20.0 },
          { id: "sk-3", name: "Textile Quality Inspection", other_name: "ការត្រួតពិនិត្យគុណភាពវាយនភណ្ឌ", default_skill_bonus: 15.0 },
        ]),
      ]);

      const loadedPositions = Array.isArray(posData) ? posData : [];
      const loadedGrades = Array.isArray(grData) ? grData : [];
      const loadedSkills = Array.isArray(skData) ? skData : [];

      setPositions(loadedPositions);
      setGrades(loadedGrades);
      setSkills(loadedSkills);

      if (initialRecordId) {
        if (initialCategory === "positions") {
          const item = loadedPositions.find((p) => p.id === initialRecordId);
          if (item) handleStartEdit(item);
        } else if (initialCategory === "grades") {
          const item = loadedGrades.find((g) => g.id === initialRecordId);
          if (item) handleStartEdit(item);
        } else if (initialCategory === "skills") {
          const item = loadedSkills.find((s) => s.id === initialRecordId);
          if (item) handleStartEdit(item);
        }
      }
    } catch {
      flashError("Failed to load master data list");
    } finally {
      setLoading(false);
    }
  }, [flashError, initialCategory, initialRecordId]);

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveTab(initialCategory);
      setEditingId(null);
      setNameInput("");
      setOtherNameInput("");
      setPointInput(100);
      setDefaultBasicWageInput(0);
      setDefaultOvertimeWageInput(0);
      setDefaultPositionBonusInput(0);
      setDefaultSkillBonusInput(0);
      setEvaluationScoreInput(0);
      setIsFormModalOpen(false);
      void loadMasterData();
    }
  }, [isOpen, initialCategory, loadMasterData]);

  const resetForm = () => {
    setEditingId(null);
    setNameInput("");
    setOtherNameInput("");
    setPointInput(100);
    setDefaultBasicWageInput(0);
    setDefaultOvertimeWageInput(0);
    setDefaultPositionBonusInput(0);
    setDefaultSkillBonusInput(0);
    setEvaluationScoreInput(0);
    setIsFormModalOpen(false);
  };

  const handleStartEdit = (item: {
    id: string;
    name: string;
    other_name?: string;
    point?: number;
    default_basic_wage_monthly?: number;
    default_overtime_basic_wage_monthly?: number;
    default_position_bonus?: number;
    default_skill_bonus?: number;
    evaluation_score_standard?: number;
  }) => {
    setEditingId(item.id);
    setNameInput(item.name);
    setOtherNameInput(item.other_name || "");
    if (item.point !== undefined) setPointInput(item.point);
    setDefaultBasicWageInput(item.default_basic_wage_monthly || 0);
    setDefaultOvertimeWageInput(item.default_overtime_basic_wage_monthly || 0);
    setDefaultPositionBonusInput(item.default_position_bonus || 0);
    setDefaultSkillBonusInput(item.default_skill_bonus || 0);
    setEvaluationScoreInput(item.evaluation_score_standard || 0);
    setIsFormModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;

    clear();

    try {
      if (activeTab === "positions") {
        if (editingId) {
          await updatePosition(editingId, {
            name: nameInput,
            other_name: otherNameInput,
            default_position_bonus: defaultPositionBonusInput,
            evaluation_score_standard: evaluationScoreInput,
          });
          setPositions((prev) =>
            prev.map((p) =>
              p.id === editingId
                ? {
                    ...p,
                    name: nameInput,
                    other_name: otherNameInput,
                    default_position_bonus: defaultPositionBonusInput,
                    evaluation_score_standard: evaluationScoreInput,
                  }
                : p
            )
          );
          onSaved("Position updated successfully");
        } else {
          // display_order_no: 0 keeps the new row sorted first, matching where it's optimistically
          // prepended below (existing rows start at 1 from their backfill migration) — reordering
          // afterward happens via drag-and-drop, same as every other row.
          const res = await createPosition({
            name: nameInput,
            other_name: otherNameInput,
            default_position_bonus: defaultPositionBonusInput,
            evaluation_score_standard: evaluationScoreInput,
            display_order_no: 0,
          });
          setPositions((prev) => [
            {
              id: res.id || "pos-" + Date.now(),
              name: nameInput,
              other_name: otherNameInput,
              default_position_bonus: defaultPositionBonusInput,
              evaluation_score_standard: evaluationScoreInput,
              display_order_no: 0,
            },
            ...prev,
          ]);
          onSaved("New Position added successfully");
        }
      } else if (activeTab === "skills") {
        if (editingId) {
          await updateSkill(editingId, {
            name: nameInput,
            other_name: otherNameInput,
            default_skill_bonus: defaultSkillBonusInput,
          });
          setSkills((prev) =>
            prev.map((s) =>
              s.id === editingId
                ? { ...s, name: nameInput, other_name: otherNameInput, default_skill_bonus: defaultSkillBonusInput }
                : s
            )
          );
          onSaved("Skill updated successfully");
        } else {
          const res = await createSkill({
            name: nameInput,
            other_name: otherNameInput,
            default_skill_bonus: defaultSkillBonusInput,
            display_order_no: 0,
          });
          setSkills((prev) => [
            {
              id: res.id || "sk-" + Date.now(),
              name: nameInput,
              other_name: otherNameInput,
              default_skill_bonus: defaultSkillBonusInput,
              display_order_no: 0,
            },
            ...prev,
          ]);
          onSaved("New Skill added successfully");
        }
      } else if (activeTab === "grades") {
        if (editingId) {
          await updateGrade(editingId, {
            name: nameInput,
            other_name: otherNameInput,
            point: pointInput,
            default_basic_wage_monthly: defaultBasicWageInput,
            default_overtime_basic_wage_monthly: defaultOvertimeWageInput,
          });
          setGrades((prev) =>
            prev.map((g) =>
              g.id === editingId
                ? {
                    ...g,
                    name: nameInput,
                    other_name: otherNameInput,
                    point: pointInput,
                    default_basic_wage_monthly: defaultBasicWageInput,
                    default_overtime_basic_wage_monthly: defaultOvertimeWageInput,
                  }
                : g
            )
          );
          onSaved("Grade updated successfully");
        } else {
          const res = await createGrade({
            name: nameInput,
            other_name: otherNameInput,
            point: pointInput,
            default_basic_wage_monthly: defaultBasicWageInput,
            default_overtime_basic_wage_monthly: defaultOvertimeWageInput,
            display_order_no: 0,
          });
          setGrades((prev) => [
            {
              id: res.id || "grade-" + Date.now(),
              name: nameInput,
              other_name: otherNameInput,
              point: pointInput,
              default_basic_wage_monthly: defaultBasicWageInput,
              default_overtime_basic_wage_monthly: defaultOvertimeWageInput,
              display_order_no: 0,
            },
            ...prev,
          ]);
          onSaved("New Grade added successfully");
        }
      }

      resetForm();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Save failed";
      flashError(msg);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Delete Master Data Item",
      message: "Are you sure you want to delete this master data item? This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    clear();

    try {
      if (activeTab === "positions") {
        await deletePosition(id);
        setPositions((prev) => prev.filter((p) => p.id !== id));
      } else if (activeTab === "skills") {
        await deleteSkill(id);
        setSkills((prev) => prev.filter((s) => s.id !== id));
      } else if (activeTab === "grades") {
        await deleteGrade(id);
        setGrades((prev) => prev.filter((g) => g.id !== id));
      }
      onSaved("Item deleted successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      if (msg.toLowerCase().includes("cannot delete") || msg.toLowerCase().includes("referenced") || msg.toLowerCase().includes("assigned")) {
        showDependencyBlocked({
          title: `Cannot Delete ${activeTab === "positions" ? "Position" : activeTab === "skills" ? "Skill" : "Grade"}`,
          message: msg,
        });
      } else {
        flashError(msg);
      }
    }
  };

  const handleReorderDrop = async (dropIndex: number) => {
    const fromIndex = draggedIndex;
    setDraggedIndex(null);
    if (fromIndex === null || fromIndex === dropIndex) return;

    try {
      if (activeTab === "positions") {
        const reordered = [...positions];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(dropIndex, 0, moved);
        const renumbered = reordered.map((p, idx) => ({ ...p, display_order_no: idx + 1 }));
        setPositions(renumbered);
        await Promise.all(renumbered.map((p) => updatePosition(p.id, { display_order_no: p.display_order_no })));
      } else if (activeTab === "skills") {
        const reordered = [...skills];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(dropIndex, 0, moved);
        const renumbered = reordered.map((s, idx) => ({ ...s, display_order_no: idx + 1 }));
        setSkills(renumbered);
        await Promise.all(renumbered.map((s) => updateSkill(s.id, { display_order_no: s.display_order_no })));
      } else {
        const reordered = [...grades];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(dropIndex, 0, moved);
        const renumbered = reordered.map((g, idx) => ({ ...g, display_order_no: idx + 1 }));
        setGrades(renumbered);
        await Promise.all(renumbered.map((g) => updateGrade(g.id, { display_order_no: g.display_order_no })));
      }
      onSaved("Display order updated");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save new order";
      flashError(msg);
    }
  };

  useScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-[95vw] sm:w-[85vw] lg:w-[65vw] h-[92vh] sm:h-[85vh] lg:h-[80vh] shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="relative flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Master Data Catalog Management</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <StatusToast variant="error" message={errorMsg} onDismiss={clearError} />
        </div>

        {/* Category Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-3 gap-2 bg-white dark:bg-slate-900 text-xs font-semibold">
          <button
            onClick={() => {
              setActiveTab("positions");
              resetForm();
            }}
            className={`px-3 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === "positions"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent} bg-slate-50 dark:bg-slate-800/50`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Job Positions ({(positions || []).length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("grades");
              resetForm();
            }}
            className={`px-3 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === "grades"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent} bg-slate-50 dark:bg-slate-800/50`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Pay Grades ({(grades || []).length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("skills");
              resetForm();
            }}
            className={`px-3 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === "skills"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent} bg-slate-50 dark:bg-slate-800/50`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Skills & Competencies ({(skills || []).length})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* List Header + Add New trigger */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Showing {activeTab === "positions" ? positions.length : activeTab === "grades" ? grades.length : skills.length} {activeTab}
            </span>
            <button
              onClick={() => {
                resetForm();
                setIsFormModalOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition-colors ${themeConfig.bgButton} ${themeConfig.bgButtonHover}`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New {activeTab === "positions" ? "Position" : activeTab === "grades" ? "Grade" : "Skill"}</span>
            </button>
          </div>

          {/* Master Item List */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono text-[11px] uppercase">
                <tr>
                  <th className="p-2.5 w-8" aria-label="Reorder" />
                  <th className="p-2.5">Title / Name</th>
                  {activeTab === "positions" && (
                    <>
                      <th className="p-2.5">Other Name (Khmer/Chinese)</th>
                      <th className="p-2.5">Default Bonus</th>
                      <th className="p-2.5">Eval Score Standard</th>
                    </>
                  )}
                  {activeTab === "skills" && (
                    <>
                      <th className="p-2.5">Other Name (Khmer/Chinese)</th>
                      <th className="p-2.5">Default Bonus</th>
                    </>
                  )}
                  {activeTab === "grades" && (
                    <>
                      <th className="p-2.5">Other Name</th>
                      <th className="p-2.5">Default Basic Wage</th>
                      <th className="p-2.5">Default Overtime Wage</th>
                      <th className="p-2.5">Rank Point</th>
                    </>
                  )}
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-slate-400 font-mono text-xs">
                      Loading Catalog Data...
                    </td>
                  </tr>
                ) : activeTab === "positions" ? (
                  positions.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      draggable
                      onDragStart={() => setDraggedIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleReorderDrop(idx)}
                    >
                      <td className="p-2.5 cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-600">
                        <GripVertical className="w-3.5 h-3.5" />
                      </td>
                      <td className="p-2.5 font-semibold">{item.name}</td>
                      <td className="p-2.5 text-slate-600 dark:text-slate-300">{item.other_name || "—"}</td>
                      <td className="p-2.5 font-mono text-amber-600 font-bold">${(item.default_position_bonus || 0).toFixed(2)}</td>
                      <td className="p-2.5 font-mono text-blue-600 font-bold">{item.evaluation_score_standard || 0} pts</td>
                      <td className="p-2.5 text-right flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleStartEdit(item)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-blue-500"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : activeTab === "skills" ? (
                  skills.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      draggable
                      onDragStart={() => setDraggedIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleReorderDrop(idx)}
                    >
                      <td className="p-2.5 cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-600">
                        <GripVertical className="w-3.5 h-3.5" />
                      </td>
                      <td className="p-2.5 font-semibold">{item.name}</td>
                      <td className="p-2.5 text-slate-600 dark:text-slate-300">{item.other_name || "—"}</td>
                      <td className="p-2.5 font-mono text-amber-600 font-bold">${(item.default_skill_bonus || 0).toFixed(2)}</td>
                      <td className="p-2.5 text-right flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleStartEdit(item)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-blue-500"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  grades.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      draggable
                      onDragStart={() => setDraggedIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleReorderDrop(idx)}
                    >
                      <td className="p-2.5 cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-600">
                        <GripVertical className="w-3.5 h-3.5" />
                      </td>
                      <td className="p-2.5 font-semibold">{item.name}</td>
                      <td className="p-2.5">{item.other_name || "—"}</td>
                      <td className="p-2.5 font-mono text-emerald-600 font-bold">${(item.default_basic_wage_monthly || 0).toFixed(2)}</td>
                      <td className="p-2.5 font-mono text-emerald-600 font-bold">${(item.default_overtime_basic_wage_monthly || 0).toFixed(2)}</td>
                      <td className="p-2.5 font-mono text-blue-600 font-bold">{item.point ?? 0}</td>
                      <td className="p-2.5 text-right flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleStartEdit(item)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-blue-500"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>

    {/* Add / Edit Form Modal — separate overlay, stacked above the list modal (z-[60] > z-50) */}
    {isFormModalOpen && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-150">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {editingId ? `Edit ${activeTab.slice(0, -1)}` : `Add New ${activeTab.slice(0, -1)}`}
            </h3>
            <button
              onClick={resetForm}
              className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Title / Name *</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={`e.g. Senior ${activeTab.slice(0, -1)}`}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Local Name (Khmer/Chinese)</label>
                <input
                  type="text"
                  value={otherNameInput}
                  onChange={(e) => setOtherNameInput(e.target.value)}
                  placeholder="e.g. អ្នកបច្ចេកទេស"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              {activeTab === "skills" && (
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Default Skill Bonus ($)</label>
                  <NumericInput
                    step="0.01"
                    value={defaultSkillBonusInput}
                    onChange={(val) => setDefaultSkillBonusInput(val)}
                    placeholder="e.g. 25.00"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {activeTab === "positions" && (
                <>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Default Position Bonus ($)</label>
                    <NumericInput
                      step="0.01"
                      value={defaultPositionBonusInput}
                      onChange={(val) => setDefaultPositionBonusInput(val)}
                      placeholder="e.g. 30.00"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Eval Score Standard</label>
                    <NumericInput
                      step="0.1"
                      value={evaluationScoreInput}
                      onChange={(val) => setEvaluationScoreInput(val)}
                      placeholder="e.g. 85.0"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {activeTab === "grades" && (
                <>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Default Basic Wage ($)</label>
                    <NumericInput
                      step="0.01"
                      value={defaultBasicWageInput}
                      onChange={(val) => setDefaultBasicWageInput(val)}
                      placeholder="e.g. 280.00"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Default Overtime Wage ($)</label>
                    <NumericInput
                      step="0.01"
                      value={defaultOvertimeWageInput}
                      onChange={(val) => setDefaultOvertimeWageInput(val)}
                      placeholder="e.g. 120.00"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Ranking Point (Weight)</label>
                    <NumericInput
                      value={pointInput}
                      onChange={(val) => setPointInput(val)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 flex items-center gap-1.5 transition-all`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingId ? "Update Item" : "Save Entry"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
}
