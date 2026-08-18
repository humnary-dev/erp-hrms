"use client";

import React, { useState, useEffect } from "react";
import {
  Boxes,
  Users,
  Factory,
  Building2,
  GitCommit,
  Landmark,
  FileText,
  ShieldAlert,
  Fingerprint,
  Clock,
  Sliders,
  MapPin,
  CalendarDays,
  Search,
  Plus,
  Shield,
  Layers,
  ArrowRight,
  X,
  Edit2,
  Trash2,
  CheckCircle2,
  Briefcase,
  Award,
  GripVertical,
  Network,
  Globe,
  Columns,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useWorkforceStore } from "@/store/useWorkforceStore";
import { THEME_CONFIGS } from "@/lib/theme";
import { formatLabel, renderBooleanCheckVector, isTrueValue, isFalseValue } from "@/lib/formatters";
import RolePermissionsMatrix from "@/components/admin/RolePermissionsMatrix";
import CoreEntityFormModal from "@/components/admin/CoreEntityFormModal";
import MasterDataManagementModal from "@/components/admin/MasterDataManagementModal";
import DepartmentFormModal from "@/components/admin/DepartmentFormModal";
import TableColumnCustomizerModal, { ColumnOption } from "@/components/workforce/TableColumnCustomizerModal";
import { useDepartmentTreeQuery } from "@/hooks/useOrgStructure";
import { useUserRole } from "@/hooks/useUserRole";
import { hasPermission } from "@/lib/rbac";
import { DepartmentTreeNodeDTO } from "@/lib/api/types";
import { useConfirm } from "@/hooks/useConfirmDialog";
import { useDependencyBlockedDialog } from "@/hooks/useDependencyBlockedDialog";
import { fetchProductionLines, updateProductionLine, deleteProductionLine, ProductionLineDTO } from "@/lib/api/lines";
import ProductionLineFormModal from "@/components/admin/ProductionLineFormModal";
import ContractFormModal from "@/components/admin/ContractFormModal";
import { fetchPlants } from "@/lib/api/plants";
import { updateDepartment, deleteDepartment, deleteEmploymentContract } from "@/lib/api/employees";
import { useEmploymentContractsQuery } from "@/hooks/useEmployeeSubResources";
import { EmploymentContractItemDTO } from "@/lib/api/types";
import { workforceKeys } from "@/lib/api/queryKeys";
import { useQueryClient } from "@tanstack/react-query";
import { useUserTableSettingQuery } from "@/hooks/useUserSettings";
import { getStoredTableColumnVisibility, setStoredTableColumnVisibility } from "@/lib/api/userSettings";

interface CoreEntity {
  id: string;
  name: string;
  code: string;
  domain: "Organization" | "Workforce" | "Time & Devices" | "Location";
  icon: React.ElementType;
  description: string;
  tags: string[];
  accentColor: {
    borderLeft: string;
    iconBg: string;
    badgeBg: string;
  };
}

const CORE_DOMAINS = [
  { id: "ALL", name: "All Domains", count: 16 },
  { id: "Organization", name: "Organization & Structure", count: 5 },
  { id: "Workforce", name: "Employment & Contracts", count: 6 },
  { id: "Time & Devices", name: "Time, Shifts & Hardware", count: 4 },
  { id: "Location", name: "Facilities & Location", count: 1 },
];

const CORE_ENTITIES: CoreEntity[] = [
  {
    id: "users",
    name: "Users & Accounts",
    code: "USERS",
    domain: "Organization",
    icon: Users,
    description: "System login identities, credentials, MFA status & security role assignments.",
    tags: ["SYSTEM_ADMIN", "HR_ADMIN", "SUPERVISOR", "Password Hash"],
    accentColor: {
      borderLeft: "border-l-violet-500 dark:border-l-violet-400",
      iconBg: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
      badgeBg: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30",
    },
  },
  {
    id: "plants",
    name: "Plants & Factory Units",
    code: "PLANTS",
    domain: "Organization",
    icon: Factory,
    description: "Manufacturing units, factory sites, regional addresses & local timezones.",
    tags: ["PPSEZ Plant 1", "PPSEZ Plant 2", "Asia/Phnom_Penh"],
    accentColor: {
      borderLeft: "border-l-amber-500 dark:border-l-amber-400",
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
      badgeBg: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
    },
  },
  {
    id: "departments",
    name: "Departments & Sub-Units",
    code: "DEPARTMENTS",
    domain: "Organization",
    icon: Building2,
    description: "Departmental tree hierarchy, parent-child structures & authorized headcount caps.",
    tags: ["SEW-01 Sewing", "CUT-01 Cutting", "QC Quality Control"],
    accentColor: {
      borderLeft: "border-l-emerald-500 dark:border-l-emerald-400",
      iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      badgeBg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    },
  },
  {
    id: "lines",
    name: "Production Lines & Bays",
    code: "PRODUCTION_LINES",
    domain: "Organization",
    icon: GitCommit,
    description: "Assembly bays, production lines & shop-floor workstation sections.",
    tags: ["SEW-LINE-01", "CUT-BAY-A", "PAK-LINE-01"],
    accentColor: {
      borderLeft: "border-l-blue-500 dark:border-l-blue-400",
      iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
      badgeBg: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30",
    },
  },
  {
    id: "cost_centers",
    name: "Cost Centers & Accounting",
    code: "COST_CENTERS",
    domain: "Organization",
    icon: Landmark,
    description: "Financial cost centers & department-to-ledger accounting code mappings.",
    tags: ["CC-SEW-PPSEZ", "CC-CUT-PPSEZ", "Financial Ledger"],
    accentColor: {
      borderLeft: "border-l-cyan-500 dark:border-l-cyan-400",
      iconBg: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
      badgeBg: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    },
  },
  {
    id: "contracts",
    name: "Employment Contracts",
    code: "EMPLOYMENT_CONTRACTS",
    domain: "Workforce",
    icon: FileText,
    description: "Permanent, FDC, probation, apprentice contract terms & basic wage defaults.",
    tags: ["UDC Permanent", "FDC 6 Months", "Probation (3m)"],
    accentColor: {
      borderLeft: "border-l-indigo-500 dark:border-l-indigo-400",
      iconBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
      badgeBg: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    },
  },
  {
    id: "positions",
    name: "Position Management",
    code: "JOB_POSITIONS",
    domain: "Workforce",
    icon: Briefcase,
    description: "Official job position titles, role definitions & organizational job catalog.",
    tags: ["Senior Technician", "Quality Inspector", "Line Operator"],
    accentColor: {
      borderLeft: "border-l-blue-500 dark:border-l-blue-400",
      iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
      badgeBg: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30",
    },
  },
  {
    id: "grades",
    name: "Pay Grades & Ranks",
    code: "PAY_GRADES",
    domain: "Workforce",
    icon: Award,
    description: "Pay grade levels, local Khmer/Chinese rank titles & point ranking weights.",
    tags: ["L1 Apprentice", "L3 Senior Operator", "L5 Specialist"],
    accentColor: {
      borderLeft: "border-l-emerald-500 dark:border-l-emerald-400",
      iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      badgeBg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    },
  },
  {
    id: "skills",
    name: "Skills & Competencies",
    code: "SKILLS",
    domain: "Workforce",
    icon: Boxes,
    description: "Manufacturing technical skill definitions, machine operation competencies & certifications.",
    tags: ["Laser Cutting", "Heavy Sewing", "Pattern Grading"],
    accentColor: {
      borderLeft: "border-l-purple-500 dark:border-l-purple-400",
      iconBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
      badgeBg: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30",
    },
  },
  {
    id: "unions",
    name: "Labor Unions",
    code: "UNIONS",
    domain: "Workforce",
    icon: ShieldAlert,
    description: "Labor union chapters, registration numbers, local numbers & monthly fee rates.",
    tags: ["CCAWDU Union", "CAMSAP Union", "NIFTUC Union"],
    accentColor: {
      borderLeft: "border-l-rose-500 dark:border-l-rose-400",
      iconBg: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
      badgeBg: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30",
    },
  },
  {
    id: "nationalities",
    name: "Nationalities & Master Countries",
    code: "NATIONALITIES",
    domain: "Workforce",
    icon: Globe,
    description: "Master sovereign nationality catalog, ISO alpha codes & international passport mappings (tbl_nationality).",
    tags: ["Cambodian (KHM)", "Chinese (CHN)", "Vietnamese (VNM)", "tbl_nationality"],
    accentColor: {
      borderLeft: "border-l-sky-500 dark:border-l-sky-400",
      iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
      badgeBg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
    },
  },
  {
    id: "biometrics",
    name: "Biometric Hardware Devices",
    code: "BIOMETRIC_DEVICES",
    domain: "Time & Devices",
    icon: Fingerprint,
    description: "Access control gate terminals, fingerprint scanners, face scanners & IP addresses.",
    tags: ["BIO-SEZ-GATE01", "192.168.100.10", "Fingerprint / Face"],
    accentColor: {
      borderLeft: "border-l-orange-500 dark:border-l-orange-400",
      iconBg: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
      badgeBg: "bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30",
    },
  },
  {
    id: "shifts",
    name: "Master Shifts",
    code: "SHIFTS",
    domain: "Time & Devices",
    icon: Clock,
    description: "Master shift schedules, daily working hours, monthly working days & off-days.",
    tags: ["SH-01 Day (07-16)", "SH-02 Night (22-06)", "8.0 hrs/day"],
    accentColor: {
      borderLeft: "border-l-teal-500 dark:border-l-teal-400",
      iconBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
      badgeBg: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30",
    },
  },
  {
    id: "attendance_rules",
    name: "Attendance & OT Rules",
    code: "ATTENDANCE_RULES",
    domain: "Time & Devices",
    icon: Sliders,
    description: "Tardiness grace periods, late-coming penalty curves & overtime calculation rules.",
    tags: ["Art. 139 Labor Law", "15m Grace Period", "1.5x / 2.0x OT"],
    accentColor: {
      borderLeft: "border-l-fuchsia-500 dark:border-l-fuchsia-400",
      iconBg: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/20",
      badgeBg: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30",
    },
  },
  {
    id: "dept_shifts",
    name: "Department Shift Mappings",
    code: "DEPARTMENT_SHIFTS",
    domain: "Time & Devices",
    icon: CalendarDays,
    description: "Department-to-shift group assignment schedules & roster linkings.",
    tags: ["Sewing -> Day Shift", "Packing -> Night Shift", "Roster Map"],
    accentColor: {
      borderLeft: "border-l-sky-500 dark:border-l-sky-400",
      iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
      badgeBg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
    },
  },
  {
    id: "location",
    name: "Locations & Facilities",
    code: "LOCATION",
    domain: "Location",
    icon: MapPin,
    description: "Physical factory addresses, geolocation coordinates, campuses & site zones.",
    tags: ["Phnom Penh SEZ", "National Road 4", "Posenchey District"],
    accentColor: {
      borderLeft: "border-l-lime-500 dark:border-l-lime-400",
      iconBg: "bg-lime-500/10 text-lime-600 dark:text-lime-400 border-lime-500/20",
      badgeBg: "bg-lime-500/10 text-lime-700 dark:text-lime-300 border-lime-500/30",
    },
  },
];

const INITIAL_MOCK_TABLE_DATA: Record<string, Array<Record<string, string>>> = {
  users: [
    { id: "usr_1", name: "Dev HR Admin", email: "hr.admin@dev-factory.test", role: "HR_ADMIN", status: "ACTIVE" },
    { id: "usr_2", name: "Dev System Admin", email: "sysadmin@dev-factory.test", role: "SYSTEM_ADMIN", status: "ACTIVE" },
    { id: "usr_3", name: "Sopheak Chan", email: "sopheak.c@dev-factory.test", role: "SUPERVISOR", status: "ACTIVE" },
  ],
  plants: [
    { id: "00000000-0000-0000-0000-000000000201", code: "PP1", name: "Phnom Penh SEZ Plant 1", timezone: "Asia/Phnom_Penh", headcount: "1,420 workers" },
    { id: "00000000-0000-0000-0000-000000000202", code: "PP2", name: "Phnom Penh SEZ Plant 2 (Textile)", timezone: "Asia/Phnom_Penh", headcount: "980 workers" },
  ],
  // "departments" intentionally omitted — that catalog is wired to real GET/POST/PATCH
  // /org/departments (see departmentRows/DepartmentFormModal below), not this mock table. The
  // dept_1..dept_7 ids referenced below by lines/cost_centers/dept_shifts are just those other,
  // still-mock entities' own internal lookup keys — unrelated to real department ids.
  lines: [
    { id: "line_1", code: "SEW-LINE-01", name: "Line 1 - Polo Shirts & Knitwear", department_id: "dept_2", display_order_no: "1", capacity: "45" },
    { id: "line_2", code: "SEW-LINE-02", name: "Line 2 - Denim & Outerwear", department_id: "dept_2", display_order_no: "2", capacity: "40" },
    { id: "line_3", code: "CUT-BAY-A", name: "Automated Laser Cutting Bay A", department_id: "dept_1", display_order_no: "3", capacity: "20" },
    { id: "line_4", code: "PAK-LINE-01", name: "Finishing, Tagging & Export Line 1", department_id: "dept_4", display_order_no: "4", capacity: "30" },
  ],
  cost_centers: [
    { id: "cc_1", code: "CC-SEW-PPSEZ", name: "Sewing Direct Labor Cost Center", department_id: "dept_2", is_active: "TRUE" },
    { id: "cc_2", code: "CC-CUT-PPSEZ", name: "Fabric Cutting & Preparation Cost Center", department_id: "dept_1", is_active: "TRUE" },
    { id: "cc_3", code: "CC-QC-PPSEZ", name: "Quality Assurance & Inspection Budget", department_id: "dept_3", is_active: "TRUE" },
    { id: "cc_4", code: "CC-LOG-PPSEZ", name: "Warehouse & Material Logistics Cost Center", department_id: "dept_6", is_active: "TRUE" },
    { id: "cc_5", code: "CC-ADM-PPSEZ", name: "General HR & Admin Overhead Budget", department_id: "dept_7", is_active: "TRUE" },
  ],
  contracts: [
    { id: "ct_1", code: "UDC-PERMANENT", name: "Undetermined Duration Contract (UDC Permanent)", other_name: "កិច្ចសន្យាការងារមិនកំណត់រយះពេល (UDC Permanent)", default_duration: "Indefinite", base_wage: "250.00" },
    { id: "ct_2", code: "FDC-06M", name: "Fixed Duration Contract 6 Months (FDC - Art. 67)", other_name: "កិច្ចសន្យាការងារមានកម្រិតរយះពេល ៦ខែ (FDC 6M)", default_duration: "6 Months", base_wage: "220.00" },
    { id: "ct_3", code: "FDC-12M", name: "Fixed Duration Contract 12 Months (FDC Renewal)", other_name: "កិច្ចសន្យាការងារមានកម្រិតរយះពេល ១២ខែ (FDC 12M)", default_duration: "12 Months", base_wage: "235.00" },
    { id: "ct_4", code: "PROBATION-03M", name: "Statutory Probationary Agreement (Art. 68)", other_name: "កិច្ចសន្យាសាកល្បងការងារ ៣ខែ (Probation)", default_duration: "3 Months", base_wage: "200.00" },
    { id: "ct_5", code: "APPRENTICE-02M", name: "Vocational Apprentice Agreement", other_name: "កិច្ចសន្យាហ្វឹកហាត់ការងារ (Apprenticeship)", default_duration: "2 Months", base_wage: "180.00" },
  ],
  unions: [
    { id: "un_1", name: "Coalition of Cambodian Apparel Workers Democratic Union (CCAWDU)", local_no: "CCAWDU-PP-104", fee: "1.00" },
    { id: "un_2", name: "Cambodian Manufacturing & Service Association Protection Union (CAMSAP)", local_no: "CAMSAP-PP-012", fee: "1.00" },
    { id: "un_3", name: "National Independent Federation of Textile Unions in Cambodia (NIFTUC)", local_no: "NIFTUC-SEZ-88", fee: "1.00" },
  ],
  nationalities: [
    { id: "nat_1", name: "Cambodian", iso_code: "KHM", display_name: "Cambodian (កម្ពុជា / 柬埔寨)" },
    { id: "nat_2", name: "Vietnamese", iso_code: "VNM", display_name: "Vietnamese (វៀតណាម / 越南)" },
    { id: "nat_3", name: "Chinese", iso_code: "CHN", display_name: "Chinese (ចិន / 中国)" },
    { id: "nat_4", name: "Thai", iso_code: "THA", display_name: "Thai (ថៃ / 泰国)" },
    { id: "nat_5", name: "Filipino", iso_code: "PHL", display_name: "Filipino (ហ្វីលីពីន / 菲律宾)" },
    { id: "nat_6", name: "Malaysian", iso_code: "MYS", display_name: "Malaysian (ម៉ាឡេស៊ី / 马来西亚)" },
    { id: "nat_7", name: "Indonesian", iso_code: "IDN", display_name: "Indonesian (ឥណ្ឌូនេស៊ី / 印度尼西亚)" },
    { id: "nat_8", name: "Myanmar", iso_code: "MMR", display_name: "Myanmar (មីយ៉ាន់ម៉ា / 缅甸)" },
    { id: "nat_9", name: "Lao", iso_code: "LAO", display_name: "Lao (ឡាវ / 老挝)" },
    { id: "nat_10", name: "Japanese", iso_code: "JPN", display_name: "Japanese (ជប៉ុន / 日本)" },
    { id: "nat_11", name: "Korean", iso_code: "KOR", display_name: "Korean (កូរ៉េ / 韩国)" },
    { id: "nat_12", name: "Singaporean", iso_code: "SGP", display_name: "Singaporean (សិង្ហបុរី / 新加坡)" },
  ],
  biometrics: [
    { id: "bio_1", name: "Gate 1 Main Turnstile Biometric Scanner", ip: "192.168.100.10", plant_id: "plt_1", type: "FINGERPRINT_CARD", status: "ONLINE" },
    { id: "bio_2", name: "Sewing Floor Entrance Facial Terminal", ip: "192.168.100.11", plant_id: "plt_1", type: "FACE_RECOGNITION", status: "ONLINE" },
    { id: "bio_3", name: "Cutting Bay Access Point Scanner", ip: "192.168.100.12", plant_id: "plt_1", type: "FINGERPRINT_CARD", status: "ONLINE" },
    { id: "bio_4", name: "Staff Canteen Attendance Terminal", ip: "192.168.100.15", plant_id: "plt_1", type: "FACE_RECOGNITION", status: "ONLINE" },
  ],
  shifts: [
    { id: "sh_1", code: "SH-01", name: "CAM-DAY-SHIFT (07:00 - 16:00, 1h lunch)", hours: "8.0 hrs/day", days: "26 days/mo", off_day: "Sunday" },
    { id: "sh_2", code: "SH-02", name: "CAM-NIGHT-SHIFT (22:00 - 06:00, 130% Art. 144)", hours: "8.0 hrs/day", days: "26 days/mo", off_day: "Sunday" },
    { id: "sh_3", code: "SH-03", name: "CAM-OT-SHIFT (16:30 - 18:30, Authorized OT)", hours: "2.0 hrs/day", days: "Flexible", off_day: "N/A" },
  ],
  attendance_rules: [
    { id: "ar_1", name: "Cambodian Labor Law Standard Rule (Art. 139 & 144)", grace_period: "15 mins", max_late: "3 times/mo", penalty: "Deduct 0.5h, 1.5x OT, 2.0x Sunday" },
  ],
  location: [
    { id: "loc_1", name: "Phnom Penh Special Economic Zone (PPSEZ)", city: "Phnom Penh", country: "Cambodia (National Road 4, Posenchey)", status: "ACTIVE" },
  ],
  dept_shifts: [
    { id: "ds_1", department_id: "dept_2", shift: "CAM-DAY-SHIFT", active_workers: "420" },
    { id: "ds_2", department_id: "dept_1", shift: "CAM-DAY-SHIFT", active_workers: "85" },
    { id: "ds_3", department_id: "dept_4", shift: "CAM-NIGHT-SHIFT", active_workers: "60" },
  ],
};

/** Flattens the department tree (GET /org/departments), preserving every field — unlike
 *  useOrgStructure's flattenDepartmentTree (which only keeps {id, label} for a plain picker), this
 *  page's Departments catalog table needs the full row (plant, headcount, active state) to render
 *  and to edit. */
function flattenDepartmentRows(nodes: DepartmentTreeNodeDTO[], depth = 0): (DepartmentTreeNodeDTO & { depth: number })[] {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenDepartmentRows(node.children ?? [], depth + 1),
  ]);
}

export default function CoreSharedPage() {
  const router = useRouter();
  const { theme } = useWorkforceStore();
  const themeConfig = THEME_CONFIGS[theme] || THEME_CONFIGS.blue;
  const role = useUserRole();
  const canCreateDepartment = hasPermission(role, "departments:create");
  const canEditDepartment = hasPermission(role, "departments:edit");
  const canDeleteDepartment = hasPermission(role, "departments:delete");

  const { data: departmentTree } = useDepartmentTreeQuery();
  const departmentRows = React.useMemo(() => flattenDepartmentRows(departmentTree ?? []), [departmentTree]);
  const confirm = useConfirm();
  const { showDependencyBlocked } = useDependencyBlockedDialog();
  const queryClient = useQueryClient();

  const [tableData, setTableData] = useState<Record<string, Array<Record<string, string>>>>(
    INITIAL_MOCK_TABLE_DATA
  );

  const [search, setSearch] = useState<string>("");
  const [selectedDomain, setSelectedDomain] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"directory" | "matrix">("directory");
  const [activeModalEntity, setActiveModalEntity] = useState<CoreEntity | null>(null);
  const [isMasterDataModalOpen, setIsMasterDataModalOpen] = useState(false);
  const [masterDataCategory, setMasterDataCategory] = useState<"positions" | "grades" | "skills">("positions");
  const [isModalColumnCustomizerOpen, setIsModalColumnCustomizerOpen] = useState(false);
  const [modalColumnVisibility, setModalColumnVisibility] = useState<Record<string, Record<string, boolean>>>({});

  const modalColumnOptions = React.useMemo<ColumnOption[]>(() => {
    if (!activeModalEntity) return [];
    if (activeModalEntity.id === "departments") {
      return [
        { id: "code", label: "Code", isMandatory: true, category: "core" },
        { id: "name", label: "Name", isMandatory: true, category: "core" },
        { id: "plant", label: "Plant", category: "org" },
        { id: "authorized_headcount", label: "Authorized Headcount", category: "org" },
        { id: "status", label: "Status", category: "core" },
      ];
    }
    const rows = tableData[activeModalEntity.id] || [];
    if (rows.length === 0) return [];
    return Object.keys(rows[0])
      .filter((k) => k !== "id" && k !== "display_order_no")
      .map((k) => ({
        id: k,
        label: formatLabel(k),
        isMandatory: k === "code" || k === "name",
        category: (k === "status" ? "core" : "employment") as "core" | "employment",
      }));
  }, [activeModalEntity, tableData]);

  // Load saved column visibility for active catalog modal from backend and local storage
  const activeModalSettingQuery = useUserTableSettingQuery(
    activeModalEntity ? `${activeModalEntity.id}_modal_table` : ""
  );

  useEffect(() => {
    if (!activeModalEntity) return;
    const tableKey = `${activeModalEntity.id}_modal_table`;
    const stored = getStoredTableColumnVisibility(tableKey);
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModalColumnVisibility((prev) => ({
        ...prev,
        [activeModalEntity.id]: stored,
      }));
    }
  }, [activeModalEntity]);

  useEffect(() => {
    if (activeModalEntity && activeModalSettingQuery.data) {
      const setting = activeModalSettingQuery.data;
      if (setting.visible_columns && setting.visible_columns.length > 0) {
        const visMap: Record<string, boolean> = {};
        modalColumnOptions.forEach((col) => {
          visMap[col.id] = setting.visible_columns.includes(col.id);
        });
        if (setting.hidden_columns) {
          setting.hidden_columns.forEach((colId) => {
            visMap[colId] = false;
          });
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setModalColumnVisibility((prev) => ({
          ...prev,
          [activeModalEntity.id]: visMap,
        }));
        setStoredTableColumnVisibility(`${activeModalEntity.id}_modal_table`, visMap);
      }
    }
  }, [activeModalEntity, activeModalSettingQuery.data, modalColumnOptions]);

  // Form Modal state for Add & Edit
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [formEntity, setFormEntity] = useState<CoreEntity | null>(null);
  const [editingRecord, setEditingRecord] = useState<Record<string, string> | null>(null);
  const [toastMessage, setToastMessage] = useState<string>("");

  // Department Add/Edit is wired to the real GET/POST/PATCH /org/departments endpoints (via
  // DepartmentFormModal) rather than the generic mock CoreEntityFormModal every other entity here
  // still uses — its "Plant" field must be a real plant_id reference, never free text.
  const [isDepartmentFormOpen, setIsDepartmentFormOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<DepartmentTreeNodeDTO | null>(null);

  // Production Lines Add/Edit is likewise wired to real GET/POST/PATCH/DELETE /org/lines endpoints
  // (via ProductionLineFormModal), not the generic mock form — its Plant/Department fields must be
  // real plant_id/department_id references. productionLines holds the raw API rows (real UUIDs) for
  // the edit modal; tableData.lines (below) holds the display-mapped version (resolved names) for
  // the read-only table view.
  const [isLineFormOpen, setIsLineFormOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<ProductionLineDTO | null>(null);
  const [productionLines, setProductionLines] = useState<ProductionLineDTO[]>([]);

  const [isContractFormOpen, setIsContractFormOpen] = useState(false);
  const [editingContractItem, setEditingContractItem] = useState<EmploymentContractItemDTO | null>(null);
  const contractsQuery = useEmploymentContractsQuery();

  // Drag-and-drop reordering for entities with a display_order_no field (currently only "lines")
  // — the raw display_order_no column is hidden from the table (see the ORDERABLE_ENTITY_IDS
  // filter below); row position communicates order instead, and dropping a row renumbers and
  // persists display_order_no for every row in the list.
  const [draggedRowIndex, setDraggedRowIndex] = useState<number | null>(null);

  // Reloads production lines from the real API and refreshes both the raw list (productionLines,
  // used by the edit form which needs real plant_id/department_id) and the display-mapped table
  // rows (tableData.lines, used by the read-only table). Called on mount and after every
  // create/update/delete/reorder so tableData.lines always reflects complete, real rows —
  // never a hand-constructed local record missing fields like display_order_no.
  const reloadProductionLines = React.useCallback(async () => {
    try {
      const data = await fetchProductionLines();
      setProductionLines(data ?? []);
      setTableData((prev) => ({
        ...prev,
        lines: (data ?? []).map((l) => ({
          id: l.id,
          code: l.code,
          name: l.name,
          section: l.section || "-",
          plant_id: l.plant?.name || l.plant_id,
          department_id: l.department?.name || l.department_id,
          display_order_no: String(l.display_order_no),
          is_active: l.is_active ? "ACTIVE" : "INACTIVE",
        })),
      }));
    } catch {
      // Leave existing tableData.lines (mock fallback) in place if the real API isn't reachable.
    }
  }, []);

  useEffect(() => {
    fetchPlants()
      .then((data) => {
        if (!data || data.length === 0) return;
        setTableData((prev) => ({
          ...prev,
          plants: data.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            timezone: p.timezone || "Asia/Phnom_Penh",
            headcount: p.headcount !== undefined ? `${p.headcount} workers` : "—",
          })),
        }));
      })
      .catch(() => {});

    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reloadProductionLines();
  }, [reloadProductionLines]);

  useEffect(() => {
    if (contractsQuery.data && contractsQuery.data.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTableData((prev) => ({
        ...prev,
        contracts: contractsQuery.data.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          other_name: c.other_name || "",
          default_duration: c.default_duration_months ? `${c.default_duration_months} Months` : "Indefinite",
          base_wage: c.default_basic_wage_monthly ? `$${c.default_basic_wage_monthly.toFixed(2)}` : "$0.00",
          next_contract: c.next_contract ? `${c.next_contract.name} (${c.next_contract.code})` : (c.next_employment_contract_id ? "Configured" : "None (Cap Policy)"),
          next_duration: c.next_contract_duration_months ? `${c.next_contract_duration_months} Months` : "—",
          status: c.is_active ? "ACTIVE" : "INACTIVE",
        })),
      }));
    }
  }, [contractsQuery.data]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const handleOpenAdd = (entity: CoreEntity) => {
    if (entity.id === "positions" || entity.id === "grades" || entity.id === "skills") {
      setMasterDataCategory(entity.id as "positions" | "grades" | "skills");
      setIsMasterDataModalOpen(true);
      return;
    }
    if (entity.id === "contracts") {
      setEditingContractItem(null);
      setIsContractFormOpen(true);
      return;
    }
    if (entity.id === "departments") {
      if (!canCreateDepartment) return;
      setEditingDepartment(null);
      setIsDepartmentFormOpen(true);
      return;
    }
    if (entity.id === "lines") {
      setEditingLine(null);
      setIsLineFormOpen(true);
      return;
    }
    setFormEntity(entity);
    setEditingRecord(null);
    setIsFormOpen(true);
  };

  const handleOpenEditDepartment = (dept: DepartmentTreeNodeDTO) => {
    if (!canEditDepartment) return;
    setEditingDepartment(dept);
    setIsDepartmentFormOpen(true);
  };

  const handleDeleteDepartment = async (dept: DepartmentTreeNodeDTO) => {
    if (!canDeleteDepartment) return;

    const ok = await confirm({
      title: `Delete Department: ${dept.name}`,
      message: `Are you sure you want to delete "${dept.name}" (${dept.code})? This action cannot be undone.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    try {
      await deleteDepartment(dept.id);
      queryClient.invalidateQueries({ queryKey: workforceKeys.departmentTree() });
      triggerToast(`Deleted department "${dept.name}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      if (
        msg.toLowerCase().includes("cannot delete") ||
        msg.toLowerCase().includes("referenced") ||
        msg.toLowerCase().includes("assigned") ||
        msg.toLowerCase().includes("dependency") ||
        msg.toLowerCase().includes("linked")
      ) {
        showDependencyBlocked({
          title: `Cannot Delete Department: ${dept.name}`,
          message: msg,
        });
      } else {
        triggerToast(`Failed to delete department: ${msg}`);
      }
    }
  };

  const handleOpenEdit = (entity: CoreEntity, record: Record<string, string>) => {
    if (entity.id === "plants") {
      router.push(`/core-shared/plants/${record.id || "plant-1"}`);
      return;
    }
    if (entity.id === "contracts") {
      const raw = (contractsQuery.data || []).find((c) => c.id === record.id || c.code === record.code);
      setEditingContractItem(raw || null);
      setIsContractFormOpen(true);
      return;
    }
    if (entity.id === "lines") {
      const raw = productionLines.find((l) => l.id === record.id);
      if (!raw) return;
      setEditingLine(raw);
      setIsLineFormOpen(true);
      return;
    }
    setFormEntity(entity);
    setEditingRecord(record);
    setIsFormOpen(true);
  };

  const handleSaveRecord = async (recordData: Record<string, string>) => {
    if (!formEntity) return;

    setTableData((prev) => {
      const currentList = prev[formEntity.id] || [];
      const existingIdx = currentList.findIndex(
        (r) => r.id === recordData.id || (editingRecord && (r.id === editingRecord.id || r.code === editingRecord.code))
      );

      let updatedList: Array<Record<string, string>>;
      if (existingIdx >= 0) {
        // Edit existing
        updatedList = [...currentList];
        updatedList[existingIdx] = recordData;
        triggerToast(`Updated ${formEntity.name} entry successfully.`);
      } else {
        // Create new
        updatedList = [recordData, ...currentList];
        triggerToast(`Added new ${formEntity.name} entry successfully.`);
      }

      return {
        ...prev,
        [formEntity.id]: updatedList,
      };
    });

    setIsFormOpen(false);
    setEditingRecord(null);
  };

  const handleDeleteRecord = async (entity: CoreEntity, record: Record<string, string>) => {
    const ok = await confirm({
      title: `Delete ${entity.name}`,
      message: `Delete this ${entity.name} entry? This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;

    try {
      if (entity.id === "lines" && record.id && !record.id.startsWith("line_")) {
        await deleteProductionLine(record.id);
        await reloadProductionLines();
      } else if (entity.id === "contracts" && record.id && !record.id.startsWith("ct_")) {
        await deleteEmploymentContract(record.id);
        queryClient.invalidateQueries({ queryKey: workforceKeys.employmentContracts() });
      } else {
        setTableData((prev) => ({
          ...prev,
          [entity.id]: (prev[entity.id] || []).filter((r) => r.id !== record.id),
        }));
      }
      triggerToast(`Deleted ${entity.name} entry.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      if (msg.toLowerCase().includes("cannot delete") || msg.toLowerCase().includes("referenced") || msg.toLowerCase().includes("assigned")) {
        showDependencyBlocked({
          title: `Cannot Delete ${entity.name}`,
          message: msg,
        });
      } else {
        triggerToast(`Failed to delete ${entity.name}: ${msg}`);
      }
    }
  };

  const handleReorderDrop = async (entity: CoreEntity, dropIndex: number) => {
    const fromIndex = draggedRowIndex;
    setDraggedRowIndex(null);
    if (fromIndex === null || fromIndex === dropIndex) return;

    const currentRows: Array<Record<string, string>> = tableData[entity.id] || [];
    const reordered = [...currentRows];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(dropIndex, 0, moved);
    const renumbered: Array<Record<string, string>> = reordered.map((row, idx) => ({
      ...row,
      display_order_no: String(idx + 1),
    }));

    setTableData((prev) => ({ ...prev, [entity.id]: renumbered }));

    if (entity.id === "lines") {
      try {
        await Promise.all(
          renumbered
            .filter((row) => row.id && !row.id.startsWith("line_"))
            .map((row) => updateProductionLine(row.id, { display_order_no: parseInt(row.display_order_no, 10) }))
        );
        await reloadProductionLines();
        triggerToast("Display order updated.");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to save new order";
        triggerToast(`Failed to save new order: ${msg}`);
      }
    }
  };

  // Departments come from the real tree API (departmentRows), not tableData, and can be nested —
  // reordering only makes sense within the same parent (siblings), so a drop onto a row with a
  // different parent_department_id is a no-op rather than reparenting the dragged department.
  const handleDepartmentReorderDrop = async (dropIndex: number) => {
    const fromIndex = draggedRowIndex;
    setDraggedRowIndex(null);
    if (fromIndex === null || fromIndex === dropIndex) return;

    const dragged = departmentRows[fromIndex];
    const target = departmentRows[dropIndex];
    if (!dragged || !target || dragged.parent_department_id !== target.parent_department_id) return;

    const siblingIndices = departmentRows
      .map((d, idx) => ({ d, idx }))
      .filter(({ d }) => d.parent_department_id === dragged.parent_department_id)
      .map(({ idx }) => idx);

    const siblingRows = siblingIndices.map((idx) => departmentRows[idx]);
    const fromSiblingPos = siblingRows.findIndex((d) => d.id === dragged.id);
    const toSiblingPos = siblingRows.findIndex((d) => d.id === target.id);
    const reorderedSiblings = [...siblingRows];
    const [moved] = reorderedSiblings.splice(fromSiblingPos, 1);
    reorderedSiblings.splice(toSiblingPos, 0, moved);

    try {
      await Promise.all(
        reorderedSiblings.map((dept, idx) =>
          updateDepartment(dept.id, {
            code: dept.code,
            name: dept.name,
            plant_id: dept.plant_id,
            parent_department_id: dept.parent_department_id || undefined,
            authorized_headcount: dept.authorized_headcount ?? 0,
            display_order_no: idx + 1,
            is_active: dept.is_active,
          })
        )
      );
      queryClient.invalidateQueries({ queryKey: workforceKeys.departmentTree() });
      triggerToast("Display order updated.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save new order";
      triggerToast(`Failed to save new order: ${msg}`);
    }
  };

  const filteredEntities = CORE_ENTITIES.filter((entity) => {
    const matchesDomain = selectedDomain === "ALL" || entity.domain === selectedDomain;
    const matchesSearch =
      entity.name.toLowerCase().includes(search.toLowerCase()) ||
      entity.code.toLowerCase().includes(search.toLowerCase()) ||
      entity.description.toLowerCase().includes(search.toLowerCase()) ||
      entity.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
    return matchesDomain && matchesSearch;
  });

  const domainGroups = [
    {
      domain: "Organization",
      title: "1. Organization & Structure",
      description: "Company hierarchy, manufacturing plants, departments, bays & financial cost centers",
      entities: filteredEntities.filter((e) => e.domain === "Organization"),
    },
    {
      domain: "Workforce",
      title: "2. Employment & Contracts",
      description: "Statutory contract templates, probation policies & labor union chapter setup",
      entities: filteredEntities.filter((e) => e.domain === "Workforce"),
    },
    {
      domain: "Time & Devices",
      title: "3. Time, Shifts & Hardware Devices",
      description: "Gate terminals, biometric hardware, shift schedules & tardiness penalty rules",
      entities: filteredEntities.filter((e) => e.domain === "Time & Devices"),
    },
    {
      domain: "Location",
      title: "4. Facilities & Location",
      description: "Physical campuses, geolocation markers & site facility boundaries",
      entities: filteredEntities.filter((e) => e.domain === "Location"),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-lg shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex items-center justify-between flex-wrap gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className={`p-2.5 rounded-xl ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent} shadow-sm`}>
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">Core-Shared Master Hub</h1>
              <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${themeConfig.badgeBg} ${themeConfig.badgeText} border ${themeConfig.badgeBorder}`}>
                12 Master Entities
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              High-density directory of organizational structures, contracts, hardware terminals & 15-module permission rules.
            </p>
          </div>
        </div>

        {/* Global View Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 text-xs">
          <button
            onClick={() => setViewMode("directory")}
            className={`px-3.5 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
              viewMode === "directory"
                ? `${themeConfig.bgButton} text-white shadow-xs`
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Master Directory (12 Cards)</span>
          </button>
          <button
            onClick={() => setViewMode("matrix")}
            className={`px-3.5 py-1.5 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
              viewMode === "matrix"
                ? `${themeConfig.bgButton} text-white shadow-xs`
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Role Permissions Matrix (15 Modules)</span>
          </button>
        </div>
      </div>

      {viewMode === "matrix" ? (
        <RolePermissionsMatrix />
      ) : (
        <>
          {/* Universal Search & Domain Filter Bar */}
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex items-center justify-between flex-wrap gap-3 shadow-xs">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search across all 12 master entities (e.g. DEPARTMENTS, Biometrics, Shifts, PU2)..."
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {CORE_DOMAINS.map((domain) => (
                <button
                  key={domain.id}
                  onClick={() => setSelectedDomain(domain.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    selectedDomain === domain.id
                      ? `${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900"
                  }`}
                >
                  <span>{domain.name}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {domain.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Categorized Visual Domain Cards Directory */}
          <div className="space-y-6">
            {domainGroups.map(
              (group) =>
                group.entities.length > 0 && (
                  <div key={group.domain} className="space-y-3">
                    {/* Domain Group Sub-header */}
                    <div className="border-b border-slate-200 dark:border-slate-800/80 pb-2 flex items-center justify-between">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                          {group.title}
                          <span className="text-[10px] font-mono font-medium text-slate-500">
                            ({group.entities.length} master items)
                          </span>
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{group.description}</p>
                      </div>
                      {group.domain === "Organization" && (
                        <button
                          onClick={() => router.push("/core-shared/org-chart")}
                          title="Organization Chart"
                          aria-label="Organization Chart"
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1.5 text-xs font-semibold"
                        >
                          <Network className="w-4 h-4 text-emerald-500" />
                          <span className="hidden sm:inline">Org Chart</span>
                        </button>
                      )}
                    </div>

                    {/* Entity Cards Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {group.entities.map((entity) => {
                        const Icon = entity.icon;
                        const recordCount = entity.id === "departments" ? departmentRows.length : (tableData[entity.id] || []).length;

                        return (
                          <div
                            key={entity.id}
                            className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-[5px] ${entity.accentColor.borderLeft} hover:border-slate-300 dark:hover:border-slate-700 rounded-lg p-4 transition-all hover:shadow-md flex flex-col justify-between group`}
                          >
                            <div className="space-y-3">
                              {/* Top Bar: Icon, Code Badge, Count */}
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  <div className={`p-2 rounded-lg ${entity.accentColor.iconBg} border shadow-2xs`}>
                                    <Icon className="w-4 h-4" />
                                  </div>
                                  <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    {formatLabel(entity.code)}
                                  </span>
                                </div>

                                <span className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border ${entity.accentColor.badgeBg}`}>
                                  {recordCount} Records
                                </span>
                              </div>

                              {/* Title & Description */}
                              <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-500 transition-colors">
                                  {entity.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                                  {entity.description}
                                </p>
                              </div>

                              {/* Tags */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {entity.tags.map((tag, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Card Footer Actions */}
                            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-2">
                              {!(entity.id === "departments" && !canCreateDepartment) && (
                                <button
                                  onClick={() => handleOpenAdd(entity)}
                                  className="px-2.5 py-1 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3 text-blue-500" />
                                  <span>Add New</span>
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  if (entity.id === "positions" || entity.id === "grades" || entity.id === "skills") {
                                    setMasterDataCategory(entity.id as "positions" | "grades" | "skills");
                                    setIsMasterDataModalOpen(true);
                                    return;
                                  }
                                  setActiveModalEntity(entity);
                                }}
                                className={`px-3 py-1 rounded text-xs font-semibold ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent} hover:opacity-90 transition-all flex items-center gap-1.5 group-hover:translate-x-0.5`}
                              >
                                <span>Manage Catalog</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )
            )}
          </div>
        </>
      )}

      {/* Focused Entity Detail Modal */}
      {activeModalEntity && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl w-[60vw] max-w-[95vw] overflow-hidden shadow-2xl space-y-0">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${themeConfig.bgSoft} ${themeConfig.textAccent} border ${themeConfig.borderAccent}`}>
                  <activeModalEntity.icon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    {activeModalEntity.name} Catalog
                    <span className="font-mono text-[10px] text-slate-400">({formatLabel(activeModalEntity.code)})</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeModalEntity.description}</p>
                </div>
              </div>

              <button
                onClick={() => setActiveModalEntity(null)}
                className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Action Bar */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 flex items-center justify-between flex-wrap gap-2 text-xs">
              <span className="font-mono text-slate-500">
                Total Records:{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  {activeModalEntity.id === "departments" ? departmentRows.length : (tableData[activeModalEntity.id] || []).length}
                </strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalColumnCustomizerOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer"
                  title="Customize visible columns for this catalog"
                >
                  <Columns className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                  <span>Columns</span>
                </button>

                {!(activeModalEntity.id === "departments" && !canCreateDepartment) && (
                  <button
                    onClick={() => handleOpenAdd(activeModalEntity)}
                    className={`px-3 py-1 rounded text-xs font-semibold text-white ${themeConfig.bgButton} flex items-center gap-1.5 shadow-xs hover:opacity-90`}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add New {formatLabel(activeModalEntity.code)}
                  </button>
                )}
              </div>
            </div>

            {/* Modal Table Content */}
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {(() => {
                const isOrderableEntity = Boolean(
                  tableData[activeModalEntity.id]?.[0] && "display_order_no" in tableData[activeModalEntity.id][0]
                );
                return activeModalEntity.id === "departments" ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="p-3 w-8" aria-label="Reorder" />
                      <th className="p-3">Code</th>
                      <th className="p-3">Name</th>
                      <th className="p-3">Plant</th>
                      <th className="p-3">Authorized Headcount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => setIsModalColumnCustomizerOpen(true)}
                            className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-2xs cursor-pointer"
                            title="Customize Table Columns"
                            aria-label="Customize Table Columns"
                          >
                            <Columns className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 bg-white dark:bg-slate-950/40">
                    {departmentRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-4 text-center text-slate-400 font-mono text-xs">
                          No departments found.
                        </td>
                      </tr>
                    ) : (
                      departmentRows.map((dept, deptIdx) => (
                        <tr
                          key={dept.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          draggable
                          onDragStart={() => setDraggedRowIndex(deptIdx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDepartmentReorderDrop(deptIdx)}
                        >
                          <td className="p-3 cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-600">
                            <GripVertical className="w-3.5 h-3.5" />
                          </td>
                          <td className="p-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{dept.code}</td>
                          <td className="p-3 text-slate-800 dark:text-slate-200 font-medium whitespace-nowrap truncate max-w-[280px]" title={dept.name}>
                            {"— ".repeat(dept.depth)}
                            {dept.name}
                          </td>
                          <td className="p-3 text-slate-800 dark:text-slate-200 whitespace-nowrap truncate max-w-[240px]" title={dept.plant ? `${dept.plant.name} (${dept.plant.code})` : "—"}>
                            {dept.plant ? `${dept.plant.name} (${dept.plant.code})` : "—"}
                          </td>
                          <td className="p-3 font-mono text-slate-600 dark:text-slate-400">{dept.authorized_headcount ?? "—"}</td>
                          <td className="p-3">
                            <span
                              className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold border ${
                                dept.is_active
                                  ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                              }`}
                            >
                              {dept.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {canEditDepartment && (
                                <button
                                  onClick={() => handleOpenEditDepartment(dept)}
                                  title="Edit Department"
                                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-blue-500" />
                                </button>
                              )}
                              {canDeleteDepartment && (
                                <button
                                  onClick={() => handleDeleteDepartment(dept)}
                                  title="Delete Department"
                                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-mono text-[10px] uppercase border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      {isOrderableEntity && <th className="p-3 w-8" aria-label="Reorder" />}
                      {tableData[activeModalEntity.id] &&
                        tableData[activeModalEntity.id].length > 0 &&
                        Object.keys(tableData[activeModalEntity.id][0] ?? {})
                          .filter((key) => key !== "id" && key !== "display_order_no" && (modalColumnVisibility[activeModalEntity.id]?.[key] !== false))
                          .map((key) => (
                            <th key={key} className="p-3">
                              {formatLabel(key)}
                            </th>
                          ))}
                      <th className="p-3 text-right">
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => setIsModalColumnCustomizerOpen(true)}
                            className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-2xs cursor-pointer"
                            title="Customize Table Columns"
                            aria-label="Customize Table Columns"
                          >
                            <Columns className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 bg-white dark:bg-slate-950/40">
                    {(tableData[activeModalEntity.id] ?? []).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                        draggable={isOrderableEntity}
                        onDragStart={isOrderableEntity ? () => setDraggedRowIndex(rIdx) : undefined}
                        onDragOver={isOrderableEntity ? (e) => e.preventDefault() : undefined}
                        onDrop={isOrderableEntity ? () => handleReorderDrop(activeModalEntity, rIdx) : undefined}
                      >
                        {isOrderableEntity && (
                          <td className="p-3 cursor-grab active:cursor-grabbing text-slate-400 dark:text-slate-600">
                            <GripVertical className="w-3.5 h-3.5" />
                          </td>
                        )}
                        {Object.entries(row)
                          .filter(([k]) => k !== "id" && k !== "display_order_no" && (modalColumnVisibility[activeModalEntity.id]?.[k] !== false))
                          .map(([k, val]) => (
                          <td key={k} className="p-3 text-slate-800 dark:text-slate-200 font-medium whitespace-nowrap truncate max-w-[240px]" title={String(val ?? "")}>
                            {k === "plant_id" ? (
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {{
                                  plt_1: "Phnom Penh SEZ Plant 1",
                                  plt_2: "Phnom Penh SEZ Plant 2 (Textile)",
                                }[String(val)] || String(val)}
                              </span>
                            ) : k === "department_id" ? (
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {{
                                  dept_1: "Fabric Cutting & Spreading",
                                  dept_2: "Garment Sewing Floor 1",
                                  dept_3: "Quality Assurance & Inspection",
                                  dept_4: "Ironing, Packing & Export",
                                  dept_5: "Sewing Machine & Facility Maintenance",
                                  dept_6: "Raw Fabric & Accessories Warehouse",
                                  dept_7: "HR, Payroll & Labor Compliance",
                                }[String(val)] || String(val)}
                              </span>
                            ) : k === "fee" || k === "contribute_fee" || k === "base_wage" ? (
                              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                ${parseFloat(String(val) || "0").toFixed(2)} / mo
                              </span>
                            ) : isTrueValue(val) || isFalseValue(val) ? (
                              renderBooleanCheckVector(val)
                            ) : k === "code" ? (
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded font-semibold border bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700">
                                {String(val)}
                              </span>
                            ) : k === "role" || k === "status" || k === "is_active" ? (
                              <span className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold border ${
                                val === "ACTIVE" || val === "ONLINE" || val === "TRUE"
                                  ? `${themeConfig.badgeBg} ${themeConfig.badgeText} ${themeConfig.badgeBorder}`
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                              }`}>
                                {formatLabel(String(val))}
                              </span>
                            ) : (
                              String(val ?? "—")
                            )}
                          </td>
                        ))}
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(activeModalEntity, row)}
                              title="Edit Entry"
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-blue-500" />
                            </button>
                            <button
                              onClick={() => handleDeleteRecord(activeModalEntity, row)}
                              title="Delete Entry"
                              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono text-[11px]">Core-Shared System Master Record</span>
              <button
                onClick={() => setActiveModalEntity(null)}
                className="px-4 py-1.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Column Customizer for Entity Catalog Modal */}
      {activeModalEntity && (
        <TableColumnCustomizerModal
          isOpen={isModalColumnCustomizerOpen}
          onClose={() => setIsModalColumnCustomizerOpen(false)}
          tableKey={`${activeModalEntity.id}_modal_table`}
          columns={modalColumnOptions}
          visibleColumns={modalColumnVisibility[activeModalEntity.id] || {}}
          onVisibilityChange={(updated) =>
            setModalColumnVisibility((prev) => ({
              ...prev,
              [activeModalEntity.id]: updated,
            }))
          }
          onSavedToast={(msg) => triggerToast(msg)}
        />
      )}

      {/* Dynamic Add / Edit Form Modal */}
      {formEntity && (
        <CoreEntityFormModal
          key={editingRecord ? editingRecord.id || editingRecord.code : "new"}
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setEditingRecord(null);
          }}
          onSave={handleSaveRecord}
          entityCode={formEntity.code}
          entityName={formEntity.name}
          editingRecord={editingRecord}
        />
      )}

      {/* Master Data Management Modal (Positions, Grades, Skills) */}
      <MasterDataManagementModal
        isOpen={isMasterDataModalOpen}
        onClose={() => setIsMasterDataModalOpen(false)}
        initialCategory={masterDataCategory}
      />

      {/* Department Add / Edit Form Modal — real POST/PATCH /org/departments, Plant is a searchable
          selection bound to plant_id, never free text. */}
      <DepartmentFormModal
        isOpen={isDepartmentFormOpen}
        onClose={() => {
          setIsDepartmentFormOpen(false);
          setEditingDepartment(null);
        }}
        onSaved={triggerToast}
        editingDepartment={editingDepartment}
        nextDisplayOrderNo={departmentRows.filter((d) => !d.parent_department_id).length + 1}
      />

      {/* Production Line Add / Edit Form Modal — real POST/PATCH /org/lines, Plant and Department
          are searchable selections bound to real ids, never free text. */}
      <ProductionLineFormModal
        isOpen={isLineFormOpen}
        onClose={() => {
          setIsLineFormOpen(false);
          setEditingLine(null);
        }}
        onSaved={(msg) => {
          triggerToast(msg);
          void reloadProductionLines();
        }}
        editingLine={editingLine}
        nextDisplayOrderNo={productionLines.length + 1}
      />

      {/* Employment Contract Add / Edit Form Modal — real POST/PATCH /employment-contracts */}
      <ContractFormModal
        isOpen={isContractFormOpen}
        onClose={() => {
          setIsContractFormOpen(false);
          setEditingContractItem(null);
        }}
        onSaved={(msg) => {
          triggerToast(msg);
          queryClient.invalidateQueries({ queryKey: workforceKeys.employmentContracts() });
        }}
        editingContract={editingContractItem}
      />
    </div>
  );
}
