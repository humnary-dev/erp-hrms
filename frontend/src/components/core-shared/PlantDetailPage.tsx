"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Factory,
  ArrowLeft,
  Save,
  AlertCircle,
  Building2,
  FileText,
  Upload,
  Globe,
  UserCheck,
  Users,
  MapPin,
  Clock,
  Edit2,
  X,
  Sliders,
  Bell,
  Coins,
  Loader2,
  ChevronUp,
  ChevronDown,
  DollarSign,
  Download,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { useThemeConfig } from "@/hooks/useThemeConfig";
import { workforceKeys } from "@/lib/api/queryKeys";
import PolicySettingsModal from "@/components/workforce/settings/PolicySettingsModal";
import ProfileSettingsModal from "@/components/workforce/settings/ProfileSettingsModal";
import AttendanceSettingsModal from "@/components/workforce/settings/AttendanceSettingsModal";
import PlantNotificationRulesModal from "@/components/workforce/settings/PlantNotificationRulesModal";
import StatusToast from "@/components/ui/StatusToast";
import { useFlashStatus } from "@/hooks/useFlashStatus";
import {
  fetchPlant,
  fetchPlantRegistration,
  updatePlant,
  updatePlantRegistration,
  uploadPlantLogo,
  fetchPlantLogoUrl,
  fetchPlantPayrollCurrency,
  fetchPlantPayrollCurrencyHistory,
  updatePlantPayrollCurrency,
  fetchPlantNbcExchangeRate,
  fetchPlantChildTaxDependentSetting,
  updatePlantChildTaxDependentSetting,
  PlantRegistrationDTO,
  PlantPayrollCurrencyDTO,
  PlantPayrollCurrencyHistoryItemDTO,
} from "@/lib/api/plants";
import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/api/client";
import { DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE } from "@/lib/familyAge";
import DateInput from "@/components/ui/DateInput";

const CURRENCY_CODES = ["USD", "KHR", "THB", "VND", "CNY"];

interface PlantDetailPageProps {
  plantId: string;
}

const IANA_TIMEZONES = [
  { value: "Asia/Phnom_Penh", label: "Asia/Phnom Penh (GMT+7)" },
  { value: "Asia/Bangkok", label: "Asia/Bangkok (GMT+7)" },
  { value: "Asia/Ho_Chi_Minh", label: "Asia/Ho Chi Minh (GMT+7)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (GMT+8)" },
  { value: "Asia/Shanghai", label: "Asia/Shanghai (GMT+8)" },
];

export default function PlantDetailPage({ plantId }: PlantDetailPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setPolicySettingsOpen } = useWorkforceStore();
  const { themeConfig } = useThemeConfig();
  const tPlantSettings = useTranslations("plantSettings");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [activeTab, setActiveTab] = useState<"company" | "settings" | "currency">("company");
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [isAttendanceSettingsOpen, setIsAttendanceSettingsOpen] = useState(false);
  const { successMsg, errorMsg, flashSuccess, flashError, clearSuccess, clearError, clear } = useFlashStatus();

  // Operational parameters state
  const [plantCode, setPlantCode] = useState("PU1");
  const [plantName, setPlantName] = useState("Plant 1 — PPSEZ Garment Assembly");
  const [plantAddress, setPlantAddress] = useState("Phnom Penh Special Economic Zone, National Road 4");
  const [plantTimezone, setPlantTimezone] = useState("Asia/Phnom_Penh");
  const [isActive, setIsActive] = useState(true);
  // Target Total Employee — plant-level authorized headcount target (top-down capacity figure),
  // editable in the Operational Parameters section and saved via PATCH /plants/:id. Distinct from
  // the bottom-up sum of department authorized_headcount and from the plant's actual current
  // headcount (`actualTotalEmployee` below, read-only from GET /org/plants).
  const [targetTotalEmployee, setTargetTotalEmployee] = useState(0);
  const [actualTotalEmployee, setActualTotalEmployee] = useState(0);

  // Backup state for cancel revert
  const [initialRegData, setInitialRegData] = useState<PlantRegistrationDTO | null>(null);

  // Statutory Registration state
  const [regData, setRegData] = useState<PlantRegistrationDTO>({
    plant_id: plantId,
    legal_name: "PPSEZ Garment Assembly Plant 1 Co., Ltd.",
    name_khmer: "រោងចក្រកាត់ដេរ ភ្នំពេញ SEZ ១",
    name_chinese: "金边特区服装一厂",
    address: "Phnom Penh Special Economic Zone, National Road 4, Sangkat Choam Chao, Khan Pur Senchey, Phnom Penh, Cambodia",
    address_khmer: "តំបន់សេដ្ឋកិច្ចពិសេសភ្នំពេញ ផ្លូវជាតិលេខ ៤ សង្កាត់ចោមចៅ ខណ្ឌពោធិ៍សែនជ័យ រាជធានីភ្នំពេញ",
    logo_url: "",
    tin: "VAT-8899112233",
    registration_no: "REG-2026-PPSEZ-001",
    enterprise_nature: "Garment & Textile Manufacturing",
    owner_name: "Chen Wei",
    owner_sex: "MALE",
    general_manager_name: "Sok Vanna",
    factory_manager_name: "Lim Chhay",
    accountant_name: "Chan Sopheap",
    hr_manager_name: "Meas Bopha",
    book_keeper_name: "Heng Rattana",
  });

  const [logoPreview, setLogoPreview] = useState<string>("");

  // Payroll Currency tab state — separate from the page's shared isEditMode/handleSave since
  // saving here creates a new effective-dated history row via PUT, not a simple field update.
  const [currency, setCurrency] = useState<PlantPayrollCurrencyDTO | null>(null);
  const [currencyHistory, setCurrencyHistory] = useState<PlantPayrollCurrencyHistoryItemDTO[]>([]);
  const [currencyEditMode, setCurrencyEditMode] = useState(false);
  const [currencyForm, setCurrencyForm] = useState({
    primary_currency: "USD",
    secondary_currency: "KHR",
    exchange_rate: "1",
    valid_from: new Date().toISOString().split("T")[0],
    change_reason: "",
  });
  const [currencySaving, setCurrencySaving] = useState(false);
  const [currencyError, setCurrencyError] = useState("");
  const [showCurrencyHistory, setShowCurrencyHistory] = useState(false);
  const [nbcRateFetching, setNbcRateFetching] = useState(false);

  const [childTaxMaxAge, setChildTaxMaxAge] = useState(DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE);
  const [childTaxMaxAgeDraft, setChildTaxMaxAgeDraft] = useState(String(DEFAULT_CHILD_TAX_DEPENDENT_MAX_AGE));
  const [childTaxSaving, setChildTaxSaving] = useState(false);
  const [childTaxEditMode, setChildTaxEditMode] = useState(false);
  const [childTaxError, setChildTaxError] = useState("");
  const [isNotificationRulesOpen, setIsNotificationRulesOpen] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [pData, rData, cData, cHistory, childTaxSetting] = await Promise.all([
          fetchPlant(plantId).catch(() => null),
          fetchPlantRegistration(plantId).catch(() => null),
          fetchPlantPayrollCurrency(plantId).catch(() => null),
          fetchPlantPayrollCurrencyHistory(plantId).catch(() => []),
          fetchPlantChildTaxDependentSetting(plantId).catch(() => null),
        ]);

        if (pData) {
          if (pData.code) setPlantCode(pData.code);
          if (pData.name) setPlantName(pData.name);
          if (pData.address) setPlantAddress(pData.address);
          if (pData.timezone) setPlantTimezone(pData.timezone);
          if (pData.is_active !== undefined) setIsActive(pData.is_active);
          setTargetTotalEmployee(pData.authorized_headcount ?? 0);
          setActualTotalEmployee(pData.headcount ?? 0);
        }

        if (rData) {
          setRegData((prev) => ({ ...prev, ...rData }));
          setInitialRegData(rData);
          // rData.logo_url is the private object storage key (e.g. "tenants/.../logo_123.jpg"),
          // not a browser-loadable URL — it's kept in regData as-is so saving other registration
          // fields round-trips the same key back to the PUT endpoint. Displaying it requires
          // resolving a presigned download URL first.
          if (rData.logo_url) {
            fetchPlantLogoUrl(plantId)
              .then((res) => setLogoPreview(res.url))
              .catch(() => {});
          }
        }

        if (cData && cData.primary_currency) {
          setCurrency(cData);
        }
        setCurrencyHistory(cHistory ?? []);
        if (childTaxSetting?.max_age) {
          setChildTaxMaxAge(childTaxSetting.max_age);
          setChildTaxMaxAgeDraft(String(childTaxSetting.max_age));
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load plant details";
        flashError(msg);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [plantId, flashError]);

  const handleInputChange = (field: keyof PlantRegistrationDTO, val: string) => {
    setRegData((prev) => ({ ...prev, [field]: val }));
  };

  const handleCancelEdits = () => {
    if (initialRegData) {
      setRegData(initialRegData);
    }
    setIsEditMode(false);
    clear();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      flashError("File must be an image format (PNG, JPG, WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      flashError("Logo image size must be less than 5MB");
      return;
    }

    try {
      const localUrl = URL.createObjectURL(file);
      setLogoPreview(localUrl);

      const res = await uploadPlantLogo(plantId, file);
      const updatedLogoUrl = res.logo_url || localUrl;
      setRegData((prev) => ({ ...prev, logo_url: updatedLogoUrl }));
      flashSuccess("Plant logo updated successfully!");
    } catch {
      flashError("Failed to upload plant logo to server");
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    clear();

    try {
      await Promise.all([
        updatePlant(plantId, {
          code: plantCode,
          name: regData.legal_name || plantName,
          address: regData.address || plantAddress,
          timezone: plantTimezone,
          is_active: isActive,
          authorized_headcount: targetTotalEmployee,
        }),
        updatePlantRegistration(plantId, {
          legal_name: regData.legal_name || plantName,
          name_khmer: regData.name_khmer,
          name_chinese: regData.name_chinese,
          address: regData.address || plantAddress,
          address_khmer: regData.address_khmer,
          logo_url: regData.logo_url || logoPreview,
          tin: regData.tin,
          registration_no: regData.registration_no,
          enterprise_nature: regData.enterprise_nature,
          owner_name: regData.owner_name,
          owner_sex: regData.owner_sex,
          general_manager_name: regData.general_manager_name,
          factory_manager_name: regData.factory_manager_name,
          accountant_name: regData.accountant_name,
          hr_manager_name: regData.hr_manager_name,
          book_keeper_name: regData.book_keeper_name,
        }),
      ]);

      setPlantName(regData.legal_name || plantName);
      setInitialRegData(regData);
      // Invalidate the plants list so the Employee List KPI card's "Total Active Headcount"
      // target (summed from each plant's authorized_headcount) reflects the just-saved target
      // immediately, instead of waiting out usePlantsQuery's 5-min staleTime.
      queryClient.invalidateQueries({ queryKey: workforceKeys.plants() });
      flashSuccess("Plant profile and registration saved successfully!");
      setIsEditMode(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save registration details";
      flashError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCurrencySave = async () => {
    setCurrencyError("");
    if (currencyForm.primary_currency === currencyForm.secondary_currency) {
      setCurrencyError("Primary and secondary currency must differ.");
      return;
    }
    const rate = Number(currencyForm.exchange_rate);
    if (!currencyForm.valid_from || !rate || rate <= 0) {
      setCurrencyError("Enter a valid exchange rate and effective date.");
      return;
    }

    setCurrencySaving(true);
    try {
      await updatePlantPayrollCurrency(plantId, {
        primary_currency: currencyForm.primary_currency,
        secondary_currency: currencyForm.secondary_currency,
        exchange_rate: rate,
        valid_from: currencyForm.valid_from,
        change_reason: currencyForm.change_reason || undefined,
      });

      const [cData, cHistory] = await Promise.all([
        fetchPlantPayrollCurrency(plantId).catch(() => null),
        fetchPlantPayrollCurrencyHistory(plantId).catch(() => []),
      ]);
      if (cData && cData.primary_currency) setCurrency(cData);
      setCurrencyHistory(cHistory ?? []);

      setCurrencyEditMode(false);
      flashSuccess("Payroll currency updated successfully!");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save payroll currency";
      setCurrencyError(msg);
    } finally {
      setCurrencySaving(false);
    }
  };

  const handleChildTaxSave = async () => {
    setChildTaxError("");
    const parsed = Number(childTaxMaxAgeDraft);
    if (!parsed || parsed < 1 || parsed > 99) {
      setChildTaxError("Enter a valid maximum age between 1 and 99.");
      return;
    }
    setChildTaxSaving(true);
    try {
      const saved = await updatePlantChildTaxDependentSetting(plantId, { max_age: parsed });
      setChildTaxMaxAge(saved.max_age);
      setChildTaxMaxAgeDraft(String(saved.max_age));
      setChildTaxEditMode(false);
      flashSuccess(tPlantSettings("childTaxDependentMaxAgeSaved"));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save child tax-dependent age cutoff";
      setChildTaxError(msg);
    } finally {
      setChildTaxSaving(false);
    }
  };

  // NBC only quotes KHR against USD
  const isNbcRatePair =
    (currencyForm.primary_currency === "USD" && currencyForm.secondary_currency === "KHR") ||
    (currencyForm.primary_currency === "KHR" && currencyForm.secondary_currency === "USD");

  const handleFetchNbcRate = async () => {
    setCurrencyError("");
    setNbcRateFetching(true);
    try {
      const { rate, as_of } = await fetchPlantNbcExchangeRate(plantId);
      const displayRate = currencyForm.primary_currency === "USD" ? rate : 1 / rate;
      setCurrencyForm((prev) => ({
        ...prev,
        exchange_rate: displayRate.toFixed(4),
        valid_from: new Date().toISOString().split("T")[0],
        change_reason: prev.change_reason || `NBC official rate as of ${as_of}`,
      }));
      flashSuccess(`Fetched NBC rate as of ${as_of} — review and save.`);
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "NBC exchange rate is temporarily unavailable — enter the rate manually";
      flashError(msg);
    } finally {
      setNbcRateFetching(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="flex items-center gap-3 text-slate-500 font-mono text-xs">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>Loading Plant Registration Profile...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Navigation & Actions Bar */}
      <div className="relative flex items-center justify-between flex-wrap gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/core-shared")}
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">{regData.legal_name || plantName}</h1>
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {plantCode}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Plant Registration Profile & Operational Parameters
            </p>
          </div>
        </div>

        {/* View / Edit Mode Controls */}
        <div className="flex items-center gap-2">
          {!isEditMode ? (
            <button
              onClick={() => setIsEditMode(true)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 flex items-center gap-1.5 shadow-xs transition-all`}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          ) : (
            <>
              <button
                onClick={handleCancelEdits}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
              <button
                onClick={() => handleSave()}
                disabled={saving}
                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving Changes..." : "Save Changes"}</span>
              </button>
            </>
          )}
        </div>
        <StatusToast variant="success" message={successMsg} onDismiss={clearSuccess} />
        <StatusToast variant="error" message={errorMsg} onDismiss={clearError} />
      </div>

      {/* UPPER SECTION: Prominent Header Card (Base Info + Uploaded Logo) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center gap-5">
        {/* Plant Logo Upload Widget */}
        <div className="relative group shrink-0">
          <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shadow-inner relative">
            {logoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoPreview} alt="Plant Logo" className="w-full h-full object-cover" />
            ) : (
              <Factory className="w-10 h-10 text-slate-400" />
            )}
            <label className="absolute inset-0 bg-slate-900/60 flex flex-col items-center justify-center text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
              <Upload className="w-4 h-4 mb-1" />
              <span>{logoPreview ? "Change Photo" : "Upload Photo"}</span>
              <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
          </div>
          <label className="absolute -bottom-1 -right-1 p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md cursor-pointer transition-transform hover:scale-105 flex items-center justify-center" title="Upload Plant Photo">
            <Upload className="w-3.5 h-3.5" />
            <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
          </label>
        </div>

        {/* Header Base Info (The 4 Primary Fields) */}
        <div className="flex-1 space-y-3 w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Legal Name (English/Official)</label>
              {isEditMode ? (
                <input
                  type="text"
                  value={regData.legal_name}
                  onChange={(e) => handleInputChange("legal_name", e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs text-slate-900 dark:text-slate-100 font-semibold"
                />
              ) : (
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{regData.legal_name || "—"}</p>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Name Khmer</label>
              {isEditMode ? (
                <input
                  type="text"
                  value={regData.name_khmer || ""}
                  onChange={(e) => handleInputChange("name_khmer", e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs text-slate-900 dark:text-slate-100"
                />
              ) : (
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{regData.name_khmer || "—"}</p>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Name Chinese</label>
              {isEditMode ? (
                <input
                  type="text"
                  value={regData.name_chinese || ""}
                  onChange={(e) => handleInputChange("name_chinese", e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs text-slate-900 dark:text-slate-100"
                />
              ) : (
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{regData.name_chinese || "—"}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Plant Physical Address</label>
            {isEditMode ? (
              <input
                type="text"
                value={regData.address || ""}
                onChange={(e) => handleInputChange("address", e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-xs text-slate-900 dark:text-slate-100"
              />
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>{regData.address || "—"}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* LOWER SECTION: Tab Strip & Content */}
      <div className="space-y-4">
        {/* Horizontal Tab Strip */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-semibold gap-4">
          <button
            onClick={() => setActiveTab("company")}
            className={`pb-2.5 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === "company"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent}`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Company Detail (Statutory Profile)</span>
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`pb-2.5 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === "settings"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent}`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Settings (Operational Parameters)</span>
          </button>

          <button
            onClick={() => setActiveTab("currency")}
            className={`pb-2.5 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === "currency"
                ? `${themeConfig.borderAccent} ${themeConfig.textAccent}`
                : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>Payroll Currency</span>
          </button>
        </div>

        {/* TAB 1: COMPANY DETAIL */}
        {activeTab === "company" && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5 text-xs">
            {/* Legal Tax & Registration */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <Globe className="w-3.5 h-3.5 text-blue-500" />
                <span>Tax & Commercial Registration Numbers</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Address Khmer</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.address_khmer || ""}
                      onChange={(e) => handleInputChange("address_khmer", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.address_khmer || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Vat TIN No.</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.tin || ""}
                      onChange={(e) => handleInputChange("tin", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-mono font-semibold text-blue-600 dark:text-blue-400">{regData.tin || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Registration No.</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.registration_no || ""}
                      onChange={(e) => handleInputChange("registration_no", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">{regData.registration_no || "—"}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Enterprise Nature / Line of Business</label>
                {isEditMode ? (
                  <input
                    type="text"
                    value={regData.enterprise_nature || ""}
                    onChange={(e) => handleInputChange("enterprise_nature", e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                  />
                ) : (
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.enterprise_nature || "—"}</p>
                )}
              </div>
            </div>

            {/* Statutory Key Officers & Leadership */}
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                <span>Statutory Enterprise Officers & Signatories</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Owner Name</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.owner_name || ""}
                      onChange={(e) => handleInputChange("owner_name", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.owner_name || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Owner Sex</label>
                  {isEditMode ? (
                    <select
                      value={regData.owner_sex || "MALE"}
                      onChange={(e) => handleInputChange("owner_sex", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.owner_sex || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">General Manager Name</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.general_manager_name || ""}
                      onChange={(e) => handleInputChange("general_manager_name", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.general_manager_name || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Factory Manager Name</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.factory_manager_name || ""}
                      onChange={(e) => handleInputChange("factory_manager_name", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.factory_manager_name || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Chief Accountant Name</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.accountant_name || ""}
                      onChange={(e) => handleInputChange("accountant_name", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.accountant_name || "—"}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">HR Manager Name</label>
                  {isEditMode ? (
                    <input
                      type="text"
                      value={regData.hr_manager_name || ""}
                      onChange={(e) => handleInputChange("hr_manager_name", e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{regData.hr_manager_name || "—"}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SETTINGS */}
        {activeTab === "settings" && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <Building2 className="w-4 h-4 text-blue-500" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">Operational Parameters & Timezone</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Plant Code</label>
                {isEditMode ? (
                  <input
                    type="text"
                    value={plantCode}
                    onChange={(e) => setPlantCode(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                  />
                ) : (
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{plantCode}</p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Timezone (IANA)</label>
                {isEditMode ? (
                  <select
                    value={plantTimezone}
                    onChange={(e) => setPlantTimezone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                  >
                    {IANA_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                    <span>{plantTimezone}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Operational Status</label>
                {isEditMode ? (
                  <div className="flex items-center gap-2 pt-1.5">
                    <input
                      type="checkbox"
                      id="isActiveToggle"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500/30"
                    />
                    <label htmlFor="isActiveToggle" className="font-semibold text-slate-700 dark:text-slate-300">
                      Active Facility Unit
                    </label>
                  </div>
                ) : (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                      isActive
                        ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {isActive ? "ACTIVE OPERATIONAL" : "INACTIVE / ARCHIVED"}
                  </span>
                )}
              </div>

              {/* Target Total Employee — plant-level authorized headcount target (top-down capacity),
                  editable and saved via PATCH /plants/:id (plants.authorized_headcount). The "actual"
                  is the plant's current employee count (GET /org/plants headcount), shown read-only as
                  "actual / target · % Authorized Capacity" mirroring the Workforce Master Registry KPI
                  card's format. Distinct from the bottom-up sum of department authorized_headcount. */}
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  Target Total Employee
                </label>
                {isEditMode ? (
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <input
                      type="number"
                      min={0}
                      value={targetTotalEmployee}
                      onChange={(e) => setTargetTotalEmployee(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <p className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {actualTotalEmployee.toLocaleString()} /{" "}
                      {targetTotalEmployee > 0 ? targetTotalEmployee.toLocaleString() : "—"}
                    </p>
                  </div>
                )}
                <p className={`text-[10px] mt-1 ${themeConfig.textAccent}`}>
                  {targetTotalEmployee > 0
                    ? `${((actualTotalEmployee / targetTotalEmployee) * 100).toFixed(1)}% Authorized Capacity`
                    : "No target set"}
                </p>
              </div>
            </div>

            {/* Policy Settings Group Cards (Profile / Attendance / Payroll / Payment) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Card 1: Profile Policy */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Profile Policy</h4>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">Tenant-wide</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Onboarding validation, ID length restrictions, max basic wage & contract end rules
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProfileSettingsOpen(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all shrink-0`}
                >
                  Configure
                </button>
              </div>

              {/* Card 2: Attendance Policy */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Attendance Policy</h4>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">Tenant-wide</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Shift compliance flags, holiday calculations & biometric log sync rules
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAttendanceSettingsOpen(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all shrink-0`}
                >
                  Configure
                </button>
              </div>

              {/* Card 3: Payroll Policy */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Payroll Policy</h4>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">Tenant & Plant</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Annual leave entitlement tiers, seniority bonus tiers & salary tax brackets
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPolicySettingsOpen(true, "annual_leave_payment", "payroll")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all shrink-0`}
                >
                  Configure
                </button>
              </div>

              {/* Card 4: Payment Policy */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">Payment Policy</h4>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">Tenant-wide</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      5% Severance contract payment, maternity leave, seniority payment & annual leave cashout
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPolicySettingsOpen(true, "meal_allowance", "payment")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all shrink-0`}
                >
                  Configure
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tPlantSettings("childTaxDependentMaxAge")}
                    </h4>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      Plant-scoped
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {tPlantSettings("childTaxDependentMaxAgeHelp")}
                  </p>
                </div>
                {!childTaxEditMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setChildTaxMaxAgeDraft(String(childTaxMaxAge));
                      setChildTaxEditMode(true);
                      setChildTaxError("");
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                )}
              </div>

              {!childTaxEditMode ? (
                <p className="font-mono font-bold text-2xl text-slate-800 dark:text-slate-200">
                  {childTaxMaxAge}{" "}
                  <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">years</span>
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="max-w-xs">
                    <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                      Maximum age (years)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={childTaxMaxAgeDraft}
                      onChange={(e) => setChildTaxMaxAgeDraft(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {childTaxError && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{childTaxError}</span>
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setChildTaxEditMode(false);
                        setChildTaxMaxAgeDraft(String(childTaxMaxAge));
                        setChildTaxError("");
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleChildTaxSave}
                      disabled={childTaxSaving}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                    >
                      {childTaxSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tPlantSettings("notificationSettings")}
                    </h4>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      Plant-scoped
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {tPlantSettings("notificationSettingsHelp")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNotificationRulesOpen(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${themeConfig.bgButton} hover:opacity-90 transition-all shrink-0`}
              >
                Configure
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: PAYROLL CURRENCY */}
        {activeTab === "currency" && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4 text-xs">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <Coins className="w-4 h-4 text-blue-500" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">Payroll Currency</h3>
            </div>

            {!currency && !currencyEditMode ? (
              <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                <p className="text-slate-500 mb-3">No payroll currency configured for this plant yet.</p>
                <button
                  onClick={() => {
                    setCurrencyEditMode(true);
                    setCurrencyForm({
                      primary_currency: "USD",
                      secondary_currency: "KHR",
                      exchange_rate: "1",
                      valid_from: new Date().toISOString().split("T")[0],
                      change_reason: "",
                    });
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                >
                  Set Up Payroll Currency
                </button>
              </div>
            ) : currency && !currencyEditMode ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Primary Currency</label>
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{currency.primary_currency}</p>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Secondary Currency</label>
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{currency.secondary_currency}</p>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Exchange Rate</label>
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    1 {currency.primary_currency} ={" "}
                    {Number(currency.exchange_rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}{" "}
                    {currency.secondary_currency}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Effective Since</label>
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{currency.valid_from}</p>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Action</label>
                  <button
                    onClick={() => {
                      setCurrencyForm({
                        primary_currency: currency.primary_currency,
                        secondary_currency: currency.secondary_currency,
                        exchange_rate: String(currency.exchange_rate),
                        valid_from: new Date().toISOString().split("T")[0],
                        change_reason: "",
                      });
                      setCurrencyEditMode(true);
                    }}
                    className="flex items-center gap-1 px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Update Rate
                  </button>
                </div>
              </div>
            ) : (
              currencyEditMode && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Primary Currency</label>
                      <select
                        value={currencyForm.primary_currency}
                        onChange={(e) => setCurrencyForm((prev) => ({ ...prev, primary_currency: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                      >
                        {CURRENCY_CODES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Secondary Currency</label>
                      <select
                        value={currencyForm.secondary_currency}
                        onChange={(e) => setCurrencyForm((prev) => ({ ...prev, secondary_currency: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                      >
                        {CURRENCY_CODES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-mono uppercase text-slate-400">Exchange Rate</label>
                        {isNbcRatePair && (
                          <button
                            type="button"
                            onClick={handleFetchNbcRate}
                            disabled={nbcRateFetching}
                            title="Prefill from the National Bank of Cambodia's official rate — review before saving"
                            className="flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 disabled:opacity-50 transition-colors"
                          >
                            {nbcRateFetching ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>Fetch Today&apos;s NBC Rate</span>
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.0001"
                        min="0"
                        value={currencyForm.exchange_rate}
                        onChange={(e) => setCurrencyForm((prev) => ({ ...prev, exchange_rate: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Effective From</label>
                      <DateInput
                        value={currencyForm.valid_from}
                        onChange={(e) => setCurrencyForm((prev) => ({ ...prev, valid_from: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Change Reason (optional)</label>
                      <input
                        type="text"
                        value={currencyForm.change_reason}
                        onChange={(e) => setCurrencyForm((prev) => ({ ...prev, change_reason: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {currencyError && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{currencyError}</span>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => {
                        setCurrencyEditMode(false);
                        setCurrencyError("");
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                    <button
                      onClick={handleCurrencySave}
                      disabled={currencySaving}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                    >
                      {currencySaving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Rate</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            )}

            <div className="pt-4">
              <button
                onClick={() => setShowCurrencyHistory(!showCurrencyHistory)}
                className="flex items-center gap-2 px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {showCurrencyHistory ? (
                  <>
                    <ChevronUp className="w-4 h-4" />
                    <span>Hide History</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>View History</span>
                  </>
                )}
              </button>

              {showCurrencyHistory && (
                <div className="mt-2 overflow-hidden overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-[11px] text-left divide-y divide-slate-100 dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-900/50">
                      <tr>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Effective From</th>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Effective To</th>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Primary</th>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Secondary</th>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Rate</th>
                        <th className="px-3 py-2 font-semibold text-slate-500 uppercase">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currencyHistory.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-4 text-center text-slate-400 italic">
                            No history yet.
                          </td>
                        </tr>
                      ) : (
                        currencyHistory.map((h, i) => (
                          <tr key={h.id || i} className="border-b border-slate-100 dark:border-slate-800 last:border-none">
                            <td className="px-3 py-2">{h.valid_from}</td>
                            <td className="px-3 py-2">{h.valid_to || "Current"}</td>
                            <td className="px-3 py-2">{h.primary_currency}</td>
                            <td className="px-3 py-2">{h.secondary_currency}</td>
                            <td className="px-3 py-2 font-mono">{h.exchange_rate}</td>
                            <td className="px-3 py-2 text-slate-500">{h.change_reason || "-"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Policy Settings Modals */}
      <PolicySettingsModal />
      <ProfileSettingsModal isOpen={isProfileSettingsOpen} onClose={() => setIsProfileSettingsOpen(false)} />
      <AttendanceSettingsModal isOpen={isAttendanceSettingsOpen} onClose={() => setIsAttendanceSettingsOpen(false)} />
      <PlantNotificationRulesModal
        plantId={plantId}
        isOpen={isNotificationRulesOpen}
        onClose={() => setIsNotificationRulesOpen(false)}
        onSavedToast={flashSuccess}
      />
    </div>
  );
}
