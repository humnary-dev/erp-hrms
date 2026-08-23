/**
 * Mock fixture data — deliberately NOT typed against `@/types/workforce`'s `Employee` anymore.
 * Phase 7 made that type match the real backend's flat `GET /employees/:id` response (no nested
 * contracts/bankAccounts/documents/etc. — those are separate endpoints now, see
 * src/lib/api/mappers.ts's doc comment). The mock layer still needs to simulate all of those
 * nested collections, so it keeps its own richer local shape and `src/mocks/db.ts` reshapes each
 * slice into the real per-endpoint DTO shape (`src/lib/api/types.ts`) at the handler boundary,
 * exactly like the real backend would.
 */

export interface MockCertification {
  id: string;
  name: string;
  code: string;
  issuedDate: string;
  expiryDate: string;
  status: "VALID" | "EXPIRING_SOON" | "EXPIRED";
}

export interface MockContract {
  id: string;
  contractType: string;
  fromDate: string;
  toDate: string;
  basicSalary: number;
  status: string;
}

export interface MockPositionHistory {
  id: string;
  effectiveDate: string;
  plantName: string;
  deptName: string;
  lineName: string;
  grade: string;
  shiftGroup: string;
  basicWageMonthly: number;
  currency?: string;
  changeReason: string;
}

export interface MockBankAccount {
  id: string;
  bankName: string;
  accountNo: string;
  accountName: string;
  splitPct: number;
  isPrimary: boolean;
  isOnHold: boolean;
  holdUntil?: string;
}

export interface MockDocument {
  id: string;
  category: string;
  fileName: string;
  uploadedAt: string;
  expiryDate?: string;
  status: "UPLOADED" | "MISSING" | "EXPIRED";
  fileHash: string;
}

export interface MockDisciplinaryRecord {
  id: string;
  referenceNo: string;
  incidentDate: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  issuedBy: string;
  status: string;
}

export interface MockAuditLog {
  id: string;
  action: string;
  fieldName?: string;
  oldValue?: string;
  newValue?: string;
  changedBy: string;
  timestamp: string;
  ipAddress: string;
}

export interface MockEmployee {
  id: string;
  empCode: string;
  badgeNo: string;
  firstName: string;
  lastName: string;
  firstNameEn: string;
  lastNameEn: string;
  nationalId: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  dateOfBirth: string;
  bloodType: string;
  nationality: string;
  mobilePrimary: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  addressLine1: string;
  photoUrl?: string;
  joinDate: string;
  probationEndDate?: string;
  employeeType: string; // tbl_employment_contract.code
  status: "ACTIVE" | "PROBATION" | "SUSPENDED" | "TERMINATED";
  plantId: string;
  plantName: string;
  deptId: string;
  deptName: string;
  lineId: string;
  lineName: string;
  shiftGroup: string;
  grade: string;
  basicWageMonthly: number;
  overtimeHourlyRate: number;
  currency?: string;
  supervisorName?: string;
  certifications: MockCertification[];
  contracts: MockContract[];
  positionHistory: MockPositionHistory[];
  bankAccounts: MockBankAccount[];
  documents: MockDocument[];
  disciplinaryRecords: MockDisciplinaryRecord[];
  auditLogs: MockAuditLog[];
}

export const MOCK_EMPLOYEES: MockEmployee[] = [
  {
    "id": "emp-001",
    "empCode": "EMP-00101",
    "badgeNo": "10001",
    "firstName": "Kolab",
    "lastName": "Vann",
    "firstNameEn": "Kolab",
    "lastNameEn": "Vann",
    "nationalId": "0977446522",
    "gender": "FEMALE",
    "dateOfBirth": "2001-11-28",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 394 936",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 560 111",
    "addressLine1": "House #263, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-04-20",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 416,
    "overtimeHourlyRate": 3.9,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-1",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-04-20",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-1",
        "contractType": "UDC",
        "fromDate": "2019-04-20",
        "toDate": "2030-12-31",
        "basicSalary": 416,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-1",
        "effectiveDate": "2019-04-20",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 416,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-1",
        "bankName": "ABA Bank",
        "accountNo": "000429497",
        "accountName": "VANN KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-1",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0977446522.pdf",
        "uploadedAt": "2019-04-20",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-1",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-04-20T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-002",
    "empCode": "EMP-00102",
    "badgeNo": "10002",
    "firstName": "Vandy",
    "lastName": "Ung",
    "firstNameEn": "Vandy",
    "lastNameEn": "Ung",
    "nationalId": "0943757517",
    "gender": "MALE",
    "dateOfBirth": "1996-06-26",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 472 572",
    "emergencyContactName": "Ung Sophalla (Family)",
    "emergencyContactMobile": "+855 89 192 508",
    "addressLine1": "House #267, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-12-17",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 327,
    "overtimeHourlyRate": 3.07,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-2",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2024-12-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-2",
        "contractType": "UDC",
        "fromDate": "2024-12-17",
        "toDate": "2030-12-31",
        "basicSalary": 327,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-2",
        "effectiveDate": "2024-12-17",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 327,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-2",
        "bankName": "Sathapana Bank",
        "accountNo": "000546109",
        "accountName": "UNG VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-2",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0943757517.pdf",
        "uploadedAt": "2024-12-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-2",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-12-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-003",
    "empCode": "EMP-00103",
    "badgeNo": "10003",
    "firstName": "Phirun",
    "lastName": "Long",
    "firstNameEn": "Phirun",
    "lastNameEn": "Long",
    "nationalId": "0990552815",
    "gender": "MALE",
    "dateOfBirth": "2000-07-17",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 593 334",
    "emergencyContactName": "Long Vanna (Family)",
    "emergencyContactMobile": "+855 89 741 817",
    "addressLine1": "House #245, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-07-19",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 256,
    "overtimeHourlyRate": 2.4,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-3",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-07-19",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-3",
        "contractType": "UDC",
        "fromDate": "2022-07-19",
        "toDate": "2030-12-31",
        "basicSalary": 256,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-3",
        "effectiveDate": "2022-07-19",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 256,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-3",
        "bankName": "Sathapana Bank",
        "accountNo": "000592207",
        "accountName": "LONG PHIRUN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-3",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0990552815.pdf",
        "uploadedAt": "2022-07-19",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-3",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-07-19T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-004",
    "empCode": "EMP-00104",
    "badgeNo": "10004",
    "firstName": "Monorom",
    "lastName": "Chheng",
    "firstNameEn": "Monorom",
    "lastNameEn": "Chheng",
    "nationalId": "0983233523",
    "gender": "MALE",
    "dateOfBirth": "1993-09-13",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 569 922",
    "emergencyContactName": "Chheng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 468 304",
    "addressLine1": "House #145, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-09-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 271,
    "overtimeHourlyRate": 2.54,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-4",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-09-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-4",
        "contractType": "UDC",
        "fromDate": "2022-09-26",
        "toDate": "2030-12-31",
        "basicSalary": 271,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-4",
        "effectiveDate": "2022-09-26",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 271,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-4",
        "bankName": "ABA Bank",
        "accountNo": "000609156",
        "accountName": "CHHENG MONOROM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-4",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0983233523.pdf",
        "uploadedAt": "2022-09-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-4",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-09-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-005",
    "empCode": "EMP-00105",
    "badgeNo": "10005",
    "firstName": "Kalyan",
    "lastName": "Sin",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Sin",
    "nationalId": "0976727300",
    "gender": "FEMALE",
    "dateOfBirth": "1998-09-22",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 479 198",
    "emergencyContactName": "Sin Chanthy (Family)",
    "emergencyContactMobile": "+855 89 865 977",
    "addressLine1": "House #222, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-05-11",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 354,
    "overtimeHourlyRate": 3.32,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-5",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2018-05-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-5",
        "contractType": "FDC",
        "fromDate": "2018-05-11",
        "toDate": "2027-12-31",
        "basicSalary": 354,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-5",
        "effectiveDate": "2018-05-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 354,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-5",
        "bankName": "ACLEDA Bank",
        "accountNo": "000571224",
        "accountName": "SIN KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-5",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0976727300.pdf",
        "uploadedAt": "2018-05-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-5",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-05-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-006",
    "empCode": "EMP-00106",
    "badgeNo": "10006",
    "firstName": "Sokha",
    "lastName": "Heng",
    "firstNameEn": "Sokha",
    "lastNameEn": "Heng",
    "nationalId": "0910028718",
    "gender": "FEMALE",
    "dateOfBirth": "1999-10-18",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 688 887",
    "emergencyContactName": "Heng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 806 837",
    "addressLine1": "House #81, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-10-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 405,
    "overtimeHourlyRate": 3.8,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-6",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-10-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-6",
        "contractType": "UDC",
        "fromDate": "2019-10-26",
        "toDate": "2030-12-31",
        "basicSalary": 405,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-6",
        "effectiveDate": "2019-10-26",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 405,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-6",
        "bankName": "Canadia Bank",
        "accountNo": "000333756",
        "accountName": "HENG SOKHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-6",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0910028718.pdf",
        "uploadedAt": "2019-10-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-6",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-10-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-007",
    "empCode": "EMP-00107",
    "badgeNo": "10007",
    "firstName": "Chanthea",
    "lastName": "Ly",
    "firstNameEn": "Chanthea",
    "lastNameEn": "Ly",
    "nationalId": "0927611550",
    "gender": "FEMALE",
    "dateOfBirth": "2004-12-17",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 175 152",
    "emergencyContactName": "Ly Sambo (Family)",
    "emergencyContactMobile": "+855 89 761 461",
    "addressLine1": "House #25, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 352,
    "overtimeHourlyRate": 3.3,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-7",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2022-02-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-7",
        "contractType": "UDC",
        "fromDate": "2022-02-14",
        "toDate": "2030-12-31",
        "basicSalary": 352,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-7",
        "effectiveDate": "2022-02-14",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 352,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-7",
        "bankName": "ACLEDA Bank",
        "accountNo": "000635180",
        "accountName": "LY CHANTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-7",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0927611550.pdf",
        "uploadedAt": "2022-02-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-7",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-008",
    "empCode": "EMP-00108",
    "badgeNo": "10008",
    "firstName": "Chanthea",
    "lastName": "Vann",
    "firstNameEn": "Chanthea",
    "lastNameEn": "Vann",
    "nationalId": "0950758128",
    "gender": "FEMALE",
    "dateOfBirth": "1999-06-04",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 660 508",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 300 762",
    "addressLine1": "House #100, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-08-19",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 382,
    "overtimeHourlyRate": 3.58,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-8",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2025-08-19",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-8",
        "contractType": "UDC",
        "fromDate": "2025-08-19",
        "toDate": "2030-12-31",
        "basicSalary": 382,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-8",
        "effectiveDate": "2025-08-19",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 382,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-8",
        "bankName": "ACLEDA Bank",
        "accountNo": "000779719",
        "accountName": "VANN CHANTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-8",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0950758128.pdf",
        "uploadedAt": "2025-08-19",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-8",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-08-19T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-009",
    "empCode": "EMP-00109",
    "badgeNo": "10009",
    "firstName": "Muny",
    "lastName": "Chheng",
    "firstNameEn": "Muny",
    "lastNameEn": "Chheng",
    "nationalId": "0916467611",
    "gender": "MALE",
    "dateOfBirth": "1999-11-07",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 524 988",
    "emergencyContactName": "Chheng Vanna (Family)",
    "emergencyContactMobile": "+855 89 492 412",
    "addressLine1": "House #107, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-12-22",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 295,
    "overtimeHourlyRate": 2.77,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-9",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-12-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-9",
        "contractType": "UDC",
        "fromDate": "2025-12-22",
        "toDate": "2030-12-31",
        "basicSalary": 295,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-9",
        "effectiveDate": "2025-12-22",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 295,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-9",
        "bankName": "ACLEDA Bank",
        "accountNo": "000283180",
        "accountName": "CHHENG MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-9",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0916467611.pdf",
        "uploadedAt": "2025-12-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-9",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-12-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-010",
    "empCode": "EMP-00110",
    "badgeNo": "10010",
    "firstName": "Serey",
    "lastName": "Poeu",
    "firstNameEn": "Serey",
    "lastNameEn": "Poeu",
    "nationalId": "0976787065",
    "gender": "MALE",
    "dateOfBirth": "1998-05-15",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 517 658",
    "emergencyContactName": "Poeu Chanthy (Family)",
    "emergencyContactMobile": "+855 89 127 460",
    "addressLine1": "House #92, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-06-17",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 221,
    "overtimeHourlyRate": 2.07,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-10",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2020-06-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-10",
        "contractType": "UDC",
        "fromDate": "2020-06-17",
        "toDate": "2030-12-31",
        "basicSalary": 221,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-10",
        "effectiveDate": "2020-06-17",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 221,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-10",
        "bankName": "ABA Bank",
        "accountNo": "000689302",
        "accountName": "POEU SEREY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-10",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0976787065.pdf",
        "uploadedAt": "2020-06-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-10",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-06-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-011",
    "empCode": "EMP-00111",
    "badgeNo": "10011",
    "firstName": "Kanha",
    "lastName": "Ly",
    "firstNameEn": "Kanha",
    "lastNameEn": "Ly",
    "nationalId": "0982259971",
    "gender": "FEMALE",
    "dateOfBirth": "1991-02-20",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 208 800",
    "emergencyContactName": "Ly Vanna (Family)",
    "emergencyContactMobile": "+855 89 877 464",
    "addressLine1": "House #106, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-09-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 396,
    "overtimeHourlyRate": 3.71,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-11",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2022-09-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-11",
        "contractType": "UDC",
        "fromDate": "2022-09-25",
        "toDate": "2030-12-31",
        "basicSalary": 396,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-11",
        "effectiveDate": "2022-09-25",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 396,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-11",
        "bankName": "Wing Bank",
        "accountNo": "000760693",
        "accountName": "LY KANHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-11",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0982259971.pdf",
        "uploadedAt": "2022-09-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-11",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-09-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-012",
    "empCode": "EMP-00112",
    "badgeNo": "10012",
    "firstName": "Dara",
    "lastName": "Sin",
    "firstNameEn": "Dara",
    "lastNameEn": "Sin",
    "nationalId": "0952084090",
    "gender": "MALE",
    "dateOfBirth": "1993-10-27",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 340 123",
    "emergencyContactName": "Sin Sambo (Family)",
    "emergencyContactMobile": "+855 89 225 196",
    "addressLine1": "House #191, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-05-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 234,
    "overtimeHourlyRate": 2.19,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-12",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2019-05-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-12",
        "contractType": "UDC",
        "fromDate": "2019-05-11",
        "toDate": "2030-12-31",
        "basicSalary": 234,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-12",
        "effectiveDate": "2019-05-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 234,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-12",
        "bankName": "ACLEDA Bank",
        "accountNo": "000917634",
        "accountName": "SIN DARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-12",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0952084090.pdf",
        "uploadedAt": "2019-05-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-12",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-05-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-013",
    "empCode": "EMP-00113",
    "badgeNo": "10013",
    "firstName": "Kalyan",
    "lastName": "Ouk",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Ouk",
    "nationalId": "0993983744",
    "gender": "FEMALE",
    "dateOfBirth": "2005-12-20",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 936 464",
    "emergencyContactName": "Ouk Vanna (Family)",
    "emergencyContactMobile": "+855 89 853 832",
    "addressLine1": "House #235, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-07-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 251,
    "overtimeHourlyRate": 2.35,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-13",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-07-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-13",
        "contractType": "UDC",
        "fromDate": "2018-07-11",
        "toDate": "2030-12-31",
        "basicSalary": 251,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-13",
        "effectiveDate": "2018-07-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 251,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-13",
        "bankName": "Sathapana Bank",
        "accountNo": "000395101",
        "accountName": "OUK KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-13",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0993983744.pdf",
        "uploadedAt": "2018-07-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-13",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-07-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-014",
    "empCode": "EMP-00114",
    "badgeNo": "10014",
    "firstName": "Sreyneat",
    "lastName": "Vann",
    "firstNameEn": "Sreyneat",
    "lastNameEn": "Vann",
    "nationalId": "0948863507",
    "gender": "FEMALE",
    "dateOfBirth": "1988-05-25",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 138 228",
    "emergencyContactName": "Vann Sambo (Family)",
    "emergencyContactMobile": "+855 89 711 763",
    "addressLine1": "House #166, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-06-19",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 391,
    "overtimeHourlyRate": 3.67,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-14",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2024-06-19",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-14",
        "contractType": "UDC",
        "fromDate": "2024-06-19",
        "toDate": "2030-12-31",
        "basicSalary": 391,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-14",
        "effectiveDate": "2024-06-19",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 391,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-14",
        "bankName": "Canadia Bank",
        "accountNo": "000545403",
        "accountName": "VANN SREYNEAT",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-14",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0948863507.pdf",
        "uploadedAt": "2024-06-19",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-14",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-06-19T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-015",
    "empCode": "EMP-00115",
    "badgeNo": "10015",
    "firstName": "Sreymom",
    "lastName": "Kim",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Kim",
    "nationalId": "0957777679",
    "gender": "FEMALE",
    "dateOfBirth": "1998-07-13",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 116 383",
    "emergencyContactName": "Kim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 527 370",
    "addressLine1": "House #173, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-07-22",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 431,
    "overtimeHourlyRate": 4.04,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-15",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2021-07-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-15",
        "contractType": "FDC",
        "fromDate": "2021-07-22",
        "toDate": "2027-12-31",
        "basicSalary": 431,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-15",
        "effectiveDate": "2021-07-22",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 431,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-15",
        "bankName": "Wing Bank",
        "accountNo": "000757224",
        "accountName": "KIM SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-15",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0957777679.pdf",
        "uploadedAt": "2021-07-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-15",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-07-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-016",
    "empCode": "EMP-00116",
    "badgeNo": "10016",
    "firstName": "Sreymom",
    "lastName": "Heng",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Heng",
    "nationalId": "0934065539",
    "gender": "FEMALE",
    "dateOfBirth": "2002-01-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 824 468",
    "emergencyContactName": "Heng Chanthy (Family)",
    "emergencyContactMobile": "+855 89 675 948",
    "addressLine1": "House #153, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-05-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 283,
    "overtimeHourlyRate": 2.65,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-16",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-05-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-16",
        "contractType": "UDC",
        "fromDate": "2026-05-11",
        "toDate": "2030-12-31",
        "basicSalary": 283,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-16",
        "effectiveDate": "2026-05-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 283,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-16",
        "bankName": "Canadia Bank",
        "accountNo": "000310742",
        "accountName": "HENG SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-16",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0934065539.pdf",
        "uploadedAt": "2026-05-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-16",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-05-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-017",
    "empCode": "EMP-00117",
    "badgeNo": "10017",
    "firstName": "Virak",
    "lastName": "Rath",
    "firstNameEn": "Virak",
    "lastNameEn": "Rath",
    "nationalId": "0971641870",
    "gender": "MALE",
    "dateOfBirth": "2005-08-18",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 754 276",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 406 481",
    "addressLine1": "House #147, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-11-19",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 284,
    "overtimeHourlyRate": 2.66,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-17",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-11-19",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-17",
        "contractType": "UDC",
        "fromDate": "2025-11-19",
        "toDate": "2030-12-31",
        "basicSalary": 284,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-17",
        "effectiveDate": "2025-11-19",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 284,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-17",
        "bankName": "Wing Bank",
        "accountNo": "000849435",
        "accountName": "RATH VIRAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-17",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0971641870.pdf",
        "uploadedAt": "2025-11-19",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-17",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-11-19T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-018",
    "empCode": "EMP-00118",
    "badgeNo": "10018",
    "firstName": "Visal",
    "lastName": "Vong",
    "firstNameEn": "Visal",
    "lastNameEn": "Vong",
    "nationalId": "0912463223",
    "gender": "MALE",
    "dateOfBirth": "2002-04-28",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 142 855",
    "emergencyContactName": "Vong Chanthy (Family)",
    "emergencyContactMobile": "+855 89 266 399",
    "addressLine1": "House #163, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-10-02",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 217,
    "overtimeHourlyRate": 2.03,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-18",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-10-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-18",
        "contractType": "FDC",
        "fromDate": "2022-10-02",
        "toDate": "2027-12-31",
        "basicSalary": 217,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-18",
        "effectiveDate": "2022-10-02",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 217,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-18",
        "bankName": "Wing Bank",
        "accountNo": "000399451",
        "accountName": "VONG VISAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-18",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0912463223.pdf",
        "uploadedAt": "2022-10-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-18",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-10-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-019",
    "empCode": "EMP-00119",
    "badgeNo": "10019",
    "firstName": "Veasna",
    "lastName": "Kim",
    "firstNameEn": "Veasna",
    "lastNameEn": "Kim",
    "nationalId": "0962158604",
    "gender": "MALE",
    "dateOfBirth": "1991-12-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 129 219",
    "emergencyContactName": "Kim Vanna (Family)",
    "emergencyContactMobile": "+855 89 962 483",
    "addressLine1": "House #44, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-10-21",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 389,
    "overtimeHourlyRate": 3.65,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-19",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-10-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-19",
        "contractType": "UDC",
        "fromDate": "2018-10-21",
        "toDate": "2030-12-31",
        "basicSalary": 389,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-19",
        "effectiveDate": "2018-10-21",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 389,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-19",
        "bankName": "Wing Bank",
        "accountNo": "000417350",
        "accountName": "KIM VEASNA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-19",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0962158604.pdf",
        "uploadedAt": "2018-10-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-19",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-10-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-020",
    "empCode": "EMP-00120",
    "badgeNo": "10020",
    "firstName": "Vandy",
    "lastName": "Tep",
    "firstNameEn": "Vandy",
    "lastNameEn": "Tep",
    "nationalId": "0930699871",
    "gender": "MALE",
    "dateOfBirth": "2004-10-08",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 223 668",
    "emergencyContactName": "Tep Chanthy (Family)",
    "emergencyContactMobile": "+855 89 948 467",
    "addressLine1": "House #245, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-02-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 337,
    "overtimeHourlyRate": 3.16,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-20",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2020-02-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-20",
        "contractType": "UDC",
        "fromDate": "2020-02-11",
        "toDate": "2030-12-31",
        "basicSalary": 337,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-20",
        "effectiveDate": "2020-02-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 337,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-20",
        "bankName": "ABA Bank",
        "accountNo": "000461883",
        "accountName": "TEP VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-20",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0930699871.pdf",
        "uploadedAt": "2020-02-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-20",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-02-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-021",
    "empCode": "EMP-00121",
    "badgeNo": "10021",
    "firstName": "Rattana",
    "lastName": "Heng",
    "firstNameEn": "Rattana",
    "lastNameEn": "Heng",
    "nationalId": "0921793294",
    "gender": "MALE",
    "dateOfBirth": "2000-05-09",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 986 805",
    "emergencyContactName": "Heng Sambo (Family)",
    "emergencyContactMobile": "+855 89 877 906",
    "addressLine1": "House #191, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-03-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 368,
    "overtimeHourlyRate": 3.45,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-21",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2021-03-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-21",
        "contractType": "UDC",
        "fromDate": "2021-03-11",
        "toDate": "2030-12-31",
        "basicSalary": 368,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-21",
        "effectiveDate": "2021-03-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Packing Line B",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 368,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-21",
        "bankName": "Canadia Bank",
        "accountNo": "000972018",
        "accountName": "HENG RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-21",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0921793294.pdf",
        "uploadedAt": "2021-03-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-21",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-03-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-022",
    "empCode": "EMP-00122",
    "badgeNo": "10022",
    "firstName": "Sreymom",
    "lastName": "Ung",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Ung",
    "nationalId": "0938571671",
    "gender": "FEMALE",
    "dateOfBirth": "1989-08-24",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 246 674",
    "emergencyContactName": "Ung Vanna (Family)",
    "emergencyContactMobile": "+855 89 374 400",
    "addressLine1": "House #246, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-07-09",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 359,
    "overtimeHourlyRate": 3.37,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-22",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2020-07-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-22",
        "contractType": "UDC",
        "fromDate": "2020-07-09",
        "toDate": "2030-12-31",
        "basicSalary": 359,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-22",
        "effectiveDate": "2020-07-09",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 359,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-22",
        "bankName": "Sathapana Bank",
        "accountNo": "000520735",
        "accountName": "UNG SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-22",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0938571671.pdf",
        "uploadedAt": "2020-07-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-22",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-07-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-023",
    "empCode": "EMP-00123",
    "badgeNo": "10023",
    "firstName": "Chenda",
    "lastName": "Chan",
    "firstNameEn": "Chenda",
    "lastNameEn": "Chan",
    "nationalId": "0983784068",
    "gender": "FEMALE",
    "dateOfBirth": "1995-11-14",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 373 672",
    "emergencyContactName": "Chan Sambo (Family)",
    "emergencyContactMobile": "+855 89 233 442",
    "addressLine1": "House #224, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-02-22",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 339,
    "overtimeHourlyRate": 3.18,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-23",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2023-02-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-23",
        "contractType": "UDC",
        "fromDate": "2023-02-22",
        "toDate": "2030-12-31",
        "basicSalary": 339,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-23",
        "effectiveDate": "2023-02-22",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 339,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-23",
        "bankName": "ABA Bank",
        "accountNo": "000992685",
        "accountName": "CHAN CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-23",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0983784068.pdf",
        "uploadedAt": "2023-02-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-23",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-02-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-024",
    "empCode": "EMP-00124",
    "badgeNo": "10024",
    "firstName": "Chanthea",
    "lastName": "Vann",
    "firstNameEn": "Chanthea",
    "lastNameEn": "Vann",
    "nationalId": "0911577597",
    "gender": "FEMALE",
    "dateOfBirth": "1986-04-21",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 809 292",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 197 259",
    "addressLine1": "House #180, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-11-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 375,
    "overtimeHourlyRate": 3.52,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-24",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2019-11-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-24",
        "contractType": "UDC",
        "fromDate": "2019-11-28",
        "toDate": "2030-12-31",
        "basicSalary": 375,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-24",
        "effectiveDate": "2019-11-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 375,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-24",
        "bankName": "Sathapana Bank",
        "accountNo": "000585977",
        "accountName": "VANN CHANTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-24",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0911577597.pdf",
        "uploadedAt": "2019-11-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-24",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-11-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-025",
    "empCode": "EMP-00125",
    "badgeNo": "10025",
    "firstName": "Vandy",
    "lastName": "Ouk",
    "firstNameEn": "Vandy",
    "lastNameEn": "Ouk",
    "nationalId": "0932921388",
    "gender": "MALE",
    "dateOfBirth": "1994-02-19",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 336 582",
    "emergencyContactName": "Ouk Sambo (Family)",
    "emergencyContactMobile": "+855 89 451 455",
    "addressLine1": "House #174, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-12-17",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 225,
    "overtimeHourlyRate": 2.11,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-25",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2024-12-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-25",
        "contractType": "FDC",
        "fromDate": "2024-12-17",
        "toDate": "2027-12-31",
        "basicSalary": 225,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-25",
        "effectiveDate": "2024-12-17",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 225,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-25",
        "bankName": "ABA Bank",
        "accountNo": "000602993",
        "accountName": "OUK VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-25",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0932921388.pdf",
        "uploadedAt": "2024-12-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-25",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-12-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-026",
    "empCode": "EMP-00126",
    "badgeNo": "10026",
    "firstName": "Serey",
    "lastName": "Ros",
    "firstNameEn": "Serey",
    "lastNameEn": "Ros",
    "nationalId": "0953893672",
    "gender": "MALE",
    "dateOfBirth": "1993-01-21",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 695 155",
    "emergencyContactName": "Ros Sophalla (Family)",
    "emergencyContactMobile": "+855 89 983 166",
    "addressLine1": "House #272, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-03-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 276,
    "overtimeHourlyRate": 2.59,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-26",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-03-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-26",
        "contractType": "UDC",
        "fromDate": "2025-03-01",
        "toDate": "2030-12-31",
        "basicSalary": 276,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-26",
        "effectiveDate": "2025-03-01",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 276,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-26",
        "bankName": "Sathapana Bank",
        "accountNo": "000658127",
        "accountName": "ROS SEREY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-26",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0953893672.pdf",
        "uploadedAt": "2025-03-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-26",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-03-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-027",
    "empCode": "EMP-00127",
    "badgeNo": "10027",
    "firstName": "Samnang",
    "lastName": "Ros",
    "firstNameEn": "Samnang",
    "lastNameEn": "Ros",
    "nationalId": "0992733156",
    "gender": "MALE",
    "dateOfBirth": "1987-09-17",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 723 319",
    "emergencyContactName": "Ros Vanna (Family)",
    "emergencyContactMobile": "+855 89 574 346",
    "addressLine1": "House #119, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-08-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 399,
    "overtimeHourlyRate": 3.74,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-27",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2023-08-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-27",
        "contractType": "UDC",
        "fromDate": "2023-08-11",
        "toDate": "2030-12-31",
        "basicSalary": 399,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-27",
        "effectiveDate": "2023-08-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 399,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-27",
        "bankName": "Sathapana Bank",
        "accountNo": "000632712",
        "accountName": "ROS SAMNANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-27",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0992733156.pdf",
        "uploadedAt": "2023-08-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-27",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-08-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-028",
    "empCode": "EMP-00128",
    "badgeNo": "10028",
    "firstName": "Kosal",
    "lastName": "Kim",
    "firstNameEn": "Kosal",
    "lastNameEn": "Kim",
    "nationalId": "0978945163",
    "gender": "MALE",
    "dateOfBirth": "1991-05-25",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 921 782",
    "emergencyContactName": "Kim Vanna (Family)",
    "emergencyContactMobile": "+855 89 387 908",
    "addressLine1": "House #165, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-03-18",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 291,
    "overtimeHourlyRate": 2.73,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-28",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-03-18",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-28",
        "contractType": "UDC",
        "fromDate": "2025-03-18",
        "toDate": "2030-12-31",
        "basicSalary": 291,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-28",
        "effectiveDate": "2025-03-18",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 291,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-28",
        "bankName": "Canadia Bank",
        "accountNo": "000245949",
        "accountName": "KIM KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-28",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0978945163.pdf",
        "uploadedAt": "2025-03-18",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-28",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-03-18T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-029",
    "empCode": "EMP-00129",
    "badgeNo": "10029",
    "firstName": "Sovann",
    "lastName": "Hok",
    "firstNameEn": "Sovann",
    "lastNameEn": "Hok",
    "nationalId": "0982520415",
    "gender": "MALE",
    "dateOfBirth": "1996-03-15",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 655 194",
    "emergencyContactName": "Hok Sophalla (Family)",
    "emergencyContactMobile": "+855 89 796 865",
    "addressLine1": "House #220, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-03-23",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 419,
    "overtimeHourlyRate": 3.93,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-29",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2020-03-23",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-29",
        "contractType": "UDC",
        "fromDate": "2020-03-23",
        "toDate": "2030-12-31",
        "basicSalary": 419,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-29",
        "effectiveDate": "2020-03-23",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 419,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-29",
        "bankName": "Wing Bank",
        "accountNo": "000440266",
        "accountName": "HOK SOVANN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-29",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0982520415.pdf",
        "uploadedAt": "2020-03-23",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-29",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-03-23T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-030",
    "empCode": "EMP-00130",
    "badgeNo": "10030",
    "firstName": "Piseth",
    "lastName": "Phon",
    "firstNameEn": "Piseth",
    "lastNameEn": "Phon",
    "nationalId": "0978214548",
    "gender": "MALE",
    "dateOfBirth": "1986-08-01",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 953 962",
    "emergencyContactName": "Phon Chanthy (Family)",
    "emergencyContactMobile": "+855 89 346 330",
    "addressLine1": "House #265, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-02-12",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 285,
    "overtimeHourlyRate": 2.67,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-30",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2018-02-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-30",
        "contractType": "UDC",
        "fromDate": "2018-02-12",
        "toDate": "2030-12-31",
        "basicSalary": 285,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-30",
        "effectiveDate": "2018-02-12",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 285,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-30",
        "bankName": "ABA Bank",
        "accountNo": "000490436",
        "accountName": "PHON PISETH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-30",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0978214548.pdf",
        "uploadedAt": "2018-02-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-30",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-02-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-031",
    "empCode": "EMP-00131",
    "badgeNo": "10031",
    "firstName": "Navy",
    "lastName": "Tep",
    "firstNameEn": "Navy",
    "lastNameEn": "Tep",
    "nationalId": "0966636259",
    "gender": "FEMALE",
    "dateOfBirth": "1998-08-28",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 804 261",
    "emergencyContactName": "Tep Vanna (Family)",
    "emergencyContactMobile": "+855 89 276 308",
    "addressLine1": "House #233, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-12-07",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 300,
    "overtimeHourlyRate": 2.81,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-31",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-12-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-31",
        "contractType": "UDC",
        "fromDate": "2023-12-07",
        "toDate": "2030-12-31",
        "basicSalary": 300,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-31",
        "effectiveDate": "2023-12-07",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 300,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-31",
        "bankName": "ABA Bank",
        "accountNo": "000548682",
        "accountName": "TEP NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-31",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0966636259.pdf",
        "uploadedAt": "2023-12-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-31",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-12-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-032",
    "empCode": "EMP-00132",
    "badgeNo": "10032",
    "firstName": "Chhay",
    "lastName": "Tep",
    "firstNameEn": "Chhay",
    "lastNameEn": "Tep",
    "nationalId": "0929445705",
    "gender": "MALE",
    "dateOfBirth": "2005-11-26",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 912 247",
    "emergencyContactName": "Tep Chanthy (Family)",
    "emergencyContactMobile": "+855 89 467 566",
    "addressLine1": "House #205, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-05-24",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 417,
    "overtimeHourlyRate": 3.91,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-32",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2022-05-24",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-32",
        "contractType": "UDC",
        "fromDate": "2022-05-24",
        "toDate": "2030-12-31",
        "basicSalary": 417,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-32",
        "effectiveDate": "2022-05-24",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 417,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-32",
        "bankName": "Wing Bank",
        "accountNo": "000763793",
        "accountName": "TEP CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-32",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0929445705.pdf",
        "uploadedAt": "2022-05-24",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-32",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-05-24T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-033",
    "empCode": "EMP-00133",
    "badgeNo": "10033",
    "firstName": "Sreymom",
    "lastName": "Meas",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Meas",
    "nationalId": "0999928734",
    "gender": "FEMALE",
    "dateOfBirth": "2002-06-25",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 640 563",
    "emergencyContactName": "Meas Vanna (Family)",
    "emergencyContactMobile": "+855 89 495 918",
    "addressLine1": "House #245, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-11-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 316,
    "overtimeHourlyRate": 2.96,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-33",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-11-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-33",
        "contractType": "UDC",
        "fromDate": "2022-11-03",
        "toDate": "2030-12-31",
        "basicSalary": 316,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-33",
        "effectiveDate": "2022-11-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 316,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-33",
        "bankName": "ABA Bank",
        "accountNo": "000601880",
        "accountName": "MEAS SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-33",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0999928734.pdf",
        "uploadedAt": "2022-11-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-33",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-11-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-034",
    "empCode": "EMP-00134",
    "badgeNo": "10034",
    "firstName": "Muny",
    "lastName": "Chan",
    "firstNameEn": "Muny",
    "lastNameEn": "Chan",
    "nationalId": "0930549175",
    "gender": "MALE",
    "dateOfBirth": "1995-03-01",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 834 256",
    "emergencyContactName": "Chan Sambo (Family)",
    "emergencyContactMobile": "+855 89 582 347",
    "addressLine1": "House #176, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-07-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 255,
    "overtimeHourlyRate": 2.39,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-34",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2019-07-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-34",
        "contractType": "UDC",
        "fromDate": "2019-07-03",
        "toDate": "2030-12-31",
        "basicSalary": 255,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-34",
        "effectiveDate": "2019-07-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 255,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-34",
        "bankName": "Sathapana Bank",
        "accountNo": "000591434",
        "accountName": "CHAN MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-34",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0930549175.pdf",
        "uploadedAt": "2019-07-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-34",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-07-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-035",
    "empCode": "EMP-00135",
    "badgeNo": "10035",
    "firstName": "Sreyneat",
    "lastName": "Keo",
    "firstNameEn": "Sreyneat",
    "lastNameEn": "Keo",
    "nationalId": "0963692266",
    "gender": "FEMALE",
    "dateOfBirth": "1992-09-28",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 594 642",
    "emergencyContactName": "Keo Vanna (Family)",
    "emergencyContactMobile": "+855 89 610 323",
    "addressLine1": "House #208, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-07-02",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 302,
    "overtimeHourlyRate": 2.83,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-35",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-07-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-35",
        "contractType": "UDC",
        "fromDate": "2023-07-02",
        "toDate": "2030-12-31",
        "basicSalary": 302,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-35",
        "effectiveDate": "2023-07-02",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 302,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-35",
        "bankName": "Sathapana Bank",
        "accountNo": "000135695",
        "accountName": "KEO SREYNEAT",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-35",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0963692266.pdf",
        "uploadedAt": "2023-07-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-35",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-07-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-036",
    "empCode": "EMP-00136",
    "badgeNo": "10036",
    "firstName": "Kosal",
    "lastName": "Poeu",
    "firstNameEn": "Kosal",
    "lastNameEn": "Poeu",
    "nationalId": "0928829146",
    "gender": "MALE",
    "dateOfBirth": "1994-04-28",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 925 322",
    "emergencyContactName": "Poeu Vanna (Family)",
    "emergencyContactMobile": "+855 89 667 274",
    "addressLine1": "House #246, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-06-09",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 421,
    "overtimeHourlyRate": 3.95,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-36",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-06-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-36",
        "contractType": "UDC",
        "fromDate": "2026-06-09",
        "toDate": "2030-12-31",
        "basicSalary": 421,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-36",
        "effectiveDate": "2026-06-09",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 421,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-36",
        "bankName": "Sathapana Bank",
        "accountNo": "000946988",
        "accountName": "POEU KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-36",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0928829146.pdf",
        "uploadedAt": "2026-06-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-36",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-06-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-037",
    "empCode": "EMP-00137",
    "badgeNo": "10037",
    "firstName": "Kolab",
    "lastName": "Long",
    "firstNameEn": "Kolab",
    "lastNameEn": "Long",
    "nationalId": "0924181213",
    "gender": "FEMALE",
    "dateOfBirth": "1998-07-01",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 558 662",
    "emergencyContactName": "Long Vanna (Family)",
    "emergencyContactMobile": "+855 89 464 810",
    "addressLine1": "House #251, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-04-02",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 224,
    "overtimeHourlyRate": 2.1,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-37",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-04-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-37",
        "contractType": "UDC",
        "fromDate": "2021-04-02",
        "toDate": "2030-12-31",
        "basicSalary": 224,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-37",
        "effectiveDate": "2021-04-02",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 224,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-37",
        "bankName": "ABA Bank",
        "accountNo": "000761106",
        "accountName": "LONG KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-37",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0924181213.pdf",
        "uploadedAt": "2021-04-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-37",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-04-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-038",
    "empCode": "EMP-00138",
    "badgeNo": "10038",
    "firstName": "Bopha",
    "lastName": "Hok",
    "firstNameEn": "Bopha",
    "lastNameEn": "Hok",
    "nationalId": "0935501820",
    "gender": "FEMALE",
    "dateOfBirth": "2005-11-16",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 271 660",
    "emergencyContactName": "Hok Chanthy (Family)",
    "emergencyContactMobile": "+855 89 607 939",
    "addressLine1": "House #39, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-05-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 226,
    "overtimeHourlyRate": 2.12,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-38",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-05-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-38",
        "contractType": "UDC",
        "fromDate": "2018-05-03",
        "toDate": "2030-12-31",
        "basicSalary": 226,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-38",
        "effectiveDate": "2018-05-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 226,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-38",
        "bankName": "ACLEDA Bank",
        "accountNo": "000469111",
        "accountName": "HOK BOPHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-38",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0935501820.pdf",
        "uploadedAt": "2018-05-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-38",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-05-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-039",
    "empCode": "EMP-00139",
    "badgeNo": "10039",
    "firstName": "Channthea",
    "lastName": "Tep",
    "firstNameEn": "Channthea",
    "lastNameEn": "Tep",
    "nationalId": "0962744893",
    "gender": "FEMALE",
    "dateOfBirth": "1999-02-08",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 616 874",
    "emergencyContactName": "Tep Sambo (Family)",
    "emergencyContactMobile": "+855 89 509 385",
    "addressLine1": "House #98, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-01-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 399,
    "overtimeHourlyRate": 3.74,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-39",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-01-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-39",
        "contractType": "UDC",
        "fromDate": "2018-01-14",
        "toDate": "2030-12-31",
        "basicSalary": 399,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-39",
        "effectiveDate": "2018-01-14",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 399,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-39",
        "bankName": "Canadia Bank",
        "accountNo": "000196904",
        "accountName": "TEP CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-39",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0962744893.pdf",
        "uploadedAt": "2018-01-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-39",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-01-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-040",
    "empCode": "EMP-00140",
    "badgeNo": "10040",
    "firstName": "Chhay",
    "lastName": "Rath",
    "firstNameEn": "Chhay",
    "lastNameEn": "Rath",
    "nationalId": "0919974432",
    "gender": "MALE",
    "dateOfBirth": "1989-10-28",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 814 609",
    "emergencyContactName": "Rath Sophalla (Family)",
    "emergencyContactMobile": "+855 89 786 680",
    "addressLine1": "House #185, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-04-27",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 378,
    "overtimeHourlyRate": 3.54,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-40",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-04-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-40",
        "contractType": "UDC",
        "fromDate": "2026-04-27",
        "toDate": "2030-12-31",
        "basicSalary": 378,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-40",
        "effectiveDate": "2026-04-27",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 378,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-40",
        "bankName": "Canadia Bank",
        "accountNo": "000473253",
        "accountName": "RATH CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-40",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0919974432.pdf",
        "uploadedAt": "2026-04-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-40",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-04-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-041",
    "empCode": "EMP-00141",
    "badgeNo": "10041",
    "firstName": "Rattana",
    "lastName": "Sar",
    "firstNameEn": "Rattana",
    "lastNameEn": "Sar",
    "nationalId": "0989357622",
    "gender": "MALE",
    "dateOfBirth": "1985-11-09",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 199 348",
    "emergencyContactName": "Sar Sophalla (Family)",
    "emergencyContactMobile": "+855 89 868 262",
    "addressLine1": "House #269, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-02-13",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 388,
    "overtimeHourlyRate": 3.64,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-41",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2021-02-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-41",
        "contractType": "UDC",
        "fromDate": "2021-02-13",
        "toDate": "2030-12-31",
        "basicSalary": 388,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-41",
        "effectiveDate": "2021-02-13",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 388,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-41",
        "bankName": "Wing Bank",
        "accountNo": "000601342",
        "accountName": "SAR RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-41",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0989357622.pdf",
        "uploadedAt": "2021-02-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-41",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-02-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-042",
    "empCode": "EMP-00142",
    "badgeNo": "10042",
    "firstName": "Kolab",
    "lastName": "Heng",
    "firstNameEn": "Kolab",
    "lastNameEn": "Heng",
    "nationalId": "0927069024",
    "gender": "FEMALE",
    "dateOfBirth": "1985-10-17",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 332 951",
    "emergencyContactName": "Heng Sambo (Family)",
    "emergencyContactMobile": "+855 89 554 929",
    "addressLine1": "House #46, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-03-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 277,
    "overtimeHourlyRate": 2.6,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-42",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-03-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-42",
        "contractType": "UDC",
        "fromDate": "2022-03-14",
        "toDate": "2030-12-31",
        "basicSalary": 277,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-42",
        "effectiveDate": "2022-03-14",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 277,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-42",
        "bankName": "ACLEDA Bank",
        "accountNo": "000387007",
        "accountName": "HENG KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-42",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0927069024.pdf",
        "uploadedAt": "2022-03-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-42",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-03-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-043",
    "empCode": "EMP-00143",
    "badgeNo": "10043",
    "firstName": "Romnea",
    "lastName": "Nhek",
    "firstNameEn": "Romnea",
    "lastNameEn": "Nhek",
    "nationalId": "0969593594",
    "gender": "FEMALE",
    "dateOfBirth": "1994-05-15",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 919 203",
    "emergencyContactName": "Nhek Chanthy (Family)",
    "emergencyContactMobile": "+855 89 494 231",
    "addressLine1": "House #183, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-08-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 266,
    "overtimeHourlyRate": 2.49,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-43",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2024-08-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-43",
        "contractType": "UDC",
        "fromDate": "2024-08-10",
        "toDate": "2030-12-31",
        "basicSalary": 266,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-43",
        "effectiveDate": "2024-08-10",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 266,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-43",
        "bankName": "ACLEDA Bank",
        "accountNo": "000662559",
        "accountName": "NHEK ROMNEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-43",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969593594.pdf",
        "uploadedAt": "2024-08-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-43",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-08-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-044",
    "empCode": "EMP-00144",
    "badgeNo": "10044",
    "firstName": "Chenda",
    "lastName": "Sam",
    "firstNameEn": "Chenda",
    "lastNameEn": "Sam",
    "nationalId": "0992734355",
    "gender": "FEMALE",
    "dateOfBirth": "2002-05-18",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 273 968",
    "emergencyContactName": "Sam Sophalla (Family)",
    "emergencyContactMobile": "+855 89 786 694",
    "addressLine1": "House #76, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-07-23",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 285,
    "overtimeHourlyRate": 2.67,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-44",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-07-23",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-44",
        "contractType": "UDC",
        "fromDate": "2026-07-23",
        "toDate": "2030-12-31",
        "basicSalary": 285,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-44",
        "effectiveDate": "2026-07-23",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 285,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-44",
        "bankName": "ABA Bank",
        "accountNo": "000493376",
        "accountName": "SAM CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-44",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0992734355.pdf",
        "uploadedAt": "2026-07-23",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-44",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-07-23T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-045",
    "empCode": "EMP-00145",
    "badgeNo": "10045",
    "firstName": "Narith",
    "lastName": "Ros",
    "firstNameEn": "Narith",
    "lastNameEn": "Ros",
    "nationalId": "0917942225",
    "gender": "MALE",
    "dateOfBirth": "2004-05-24",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 869 498",
    "emergencyContactName": "Ros Chanthy (Family)",
    "emergencyContactMobile": "+855 89 113 531",
    "addressLine1": "House #231, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-10-17",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 297,
    "overtimeHourlyRate": 2.78,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-45",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2018-10-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-45",
        "contractType": "UDC",
        "fromDate": "2018-10-17",
        "toDate": "2030-12-31",
        "basicSalary": 297,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-45",
        "effectiveDate": "2018-10-17",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 297,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-45",
        "bankName": "Sathapana Bank",
        "accountNo": "000753067",
        "accountName": "ROS NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-45",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0917942225.pdf",
        "uploadedAt": "2018-10-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-45",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-10-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-046",
    "empCode": "EMP-00146",
    "badgeNo": "10046",
    "firstName": "Virak",
    "lastName": "Pen",
    "firstNameEn": "Virak",
    "lastNameEn": "Pen",
    "nationalId": "0942749614",
    "gender": "MALE",
    "dateOfBirth": "2002-10-13",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 294 482",
    "emergencyContactName": "Pen Vanna (Family)",
    "emergencyContactMobile": "+855 89 658 186",
    "addressLine1": "House #63, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-12-28",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 284,
    "overtimeHourlyRate": 2.66,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-46",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-12-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-46",
        "contractType": "FDC",
        "fromDate": "2023-12-28",
        "toDate": "2027-12-31",
        "basicSalary": 284,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-46",
        "effectiveDate": "2023-12-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 284,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-46",
        "bankName": "ACLEDA Bank",
        "accountNo": "000327905",
        "accountName": "PEN VIRAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-46",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0942749614.pdf",
        "uploadedAt": "2023-12-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-46",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-12-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-047",
    "empCode": "EMP-00147",
    "badgeNo": "10047",
    "firstName": "Chenda",
    "lastName": "Vong",
    "firstNameEn": "Chenda",
    "lastNameEn": "Vong",
    "nationalId": "0971386447",
    "gender": "FEMALE",
    "dateOfBirth": "2004-06-21",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 201 759",
    "emergencyContactName": "Vong Vanna (Family)",
    "emergencyContactMobile": "+855 89 946 938",
    "addressLine1": "House #109, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-11-04",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 214,
    "overtimeHourlyRate": 2.01,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-47",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2026-11-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-47",
        "contractType": "UDC",
        "fromDate": "2026-11-04",
        "toDate": "2030-12-31",
        "basicSalary": 214,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-47",
        "effectiveDate": "2026-11-04",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 214,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-47",
        "bankName": "Wing Bank",
        "accountNo": "000609306",
        "accountName": "VONG CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-47",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0971386447.pdf",
        "uploadedAt": "2026-11-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-47",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-11-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-048",
    "empCode": "EMP-00148",
    "badgeNo": "10048",
    "firstName": "Rithy",
    "lastName": "Ouk",
    "firstNameEn": "Rithy",
    "lastNameEn": "Ouk",
    "nationalId": "0934309317",
    "gender": "MALE",
    "dateOfBirth": "1988-02-12",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 162 559",
    "emergencyContactName": "Ouk Sophalla (Family)",
    "emergencyContactMobile": "+855 89 459 865",
    "addressLine1": "House #62, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-03-15",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 209,
    "overtimeHourlyRate": 1.96,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-48",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-03-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-48",
        "contractType": "FDC",
        "fromDate": "2021-03-15",
        "toDate": "2027-12-31",
        "basicSalary": 209,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-48",
        "effectiveDate": "2021-03-15",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 209,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-48",
        "bankName": "ACLEDA Bank",
        "accountNo": "000527454",
        "accountName": "OUK RITHY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-48",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0934309317.pdf",
        "uploadedAt": "2021-03-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-48",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-03-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-049",
    "empCode": "EMP-00149",
    "badgeNo": "10049",
    "firstName": "Khemara",
    "lastName": "Yim",
    "firstNameEn": "Khemara",
    "lastNameEn": "Yim",
    "nationalId": "0995938909",
    "gender": "MALE",
    "dateOfBirth": "1987-05-23",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 473 870",
    "emergencyContactName": "Yim Vanna (Family)",
    "emergencyContactMobile": "+855 89 520 997",
    "addressLine1": "House #54, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-09-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 217,
    "overtimeHourlyRate": 2.03,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-49",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2026-09-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-49",
        "contractType": "UDC",
        "fromDate": "2026-09-08",
        "toDate": "2030-12-31",
        "basicSalary": 217,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-49",
        "effectiveDate": "2026-09-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 217,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-49",
        "bankName": "Wing Bank",
        "accountNo": "000905633",
        "accountName": "YIM KHEMARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-49",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0995938909.pdf",
        "uploadedAt": "2026-09-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-49",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-09-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-050",
    "empCode": "EMP-00150",
    "badgeNo": "10050",
    "firstName": "Vannak",
    "lastName": "Lim",
    "firstNameEn": "Vannak",
    "lastNameEn": "Lim",
    "nationalId": "0952837145",
    "gender": "MALE",
    "dateOfBirth": "1998-10-28",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 856 972",
    "emergencyContactName": "Lim Sambo (Family)",
    "emergencyContactMobile": "+855 89 312 824",
    "addressLine1": "House #238, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-04-24",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 300,
    "overtimeHourlyRate": 2.81,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-50",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-04-24",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-50",
        "contractType": "UDC",
        "fromDate": "2022-04-24",
        "toDate": "2030-12-31",
        "basicSalary": 300,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-50",
        "effectiveDate": "2022-04-24",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 300,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-50",
        "bankName": "Sathapana Bank",
        "accountNo": "000475203",
        "accountName": "LIM VANNAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-50",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0952837145.pdf",
        "uploadedAt": "2022-04-24",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-50",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-04-24T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-051",
    "empCode": "EMP-00151",
    "badgeNo": "10051",
    "firstName": "Kosal",
    "lastName": "Nhem",
    "firstNameEn": "Kosal",
    "lastNameEn": "Nhem",
    "nationalId": "0945631947",
    "gender": "MALE",
    "dateOfBirth": "1994-02-28",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 723 485",
    "emergencyContactName": "Nhem Vanna (Family)",
    "emergencyContactMobile": "+855 89 481 990",
    "addressLine1": "House #232, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-01-07",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 250,
    "overtimeHourlyRate": 2.34,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-51",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-01-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-51",
        "contractType": "UDC",
        "fromDate": "2021-01-07",
        "toDate": "2030-12-31",
        "basicSalary": 250,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-51",
        "effectiveDate": "2021-01-07",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 250,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-51",
        "bankName": "ACLEDA Bank",
        "accountNo": "000574889",
        "accountName": "NHEM KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-51",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0945631947.pdf",
        "uploadedAt": "2021-01-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-51",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-01-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-052",
    "empCode": "EMP-00152",
    "badgeNo": "10052",
    "firstName": "Sreymom",
    "lastName": "Vann",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Vann",
    "nationalId": "0986423399",
    "gender": "FEMALE",
    "dateOfBirth": "1997-06-01",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 653 657",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 218 888",
    "addressLine1": "House #181, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-07-24",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 324,
    "overtimeHourlyRate": 3.04,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-52",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2023-07-24",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-52",
        "contractType": "FDC",
        "fromDate": "2023-07-24",
        "toDate": "2027-12-31",
        "basicSalary": 324,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-52",
        "effectiveDate": "2023-07-24",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 324,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-52",
        "bankName": "ABA Bank",
        "accountNo": "000374335",
        "accountName": "VANN SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-52",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0986423399.pdf",
        "uploadedAt": "2023-07-24",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-52",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-07-24T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-053",
    "empCode": "EMP-00153",
    "badgeNo": "10053",
    "firstName": "Makara",
    "lastName": "Nhem",
    "firstNameEn": "Makara",
    "lastNameEn": "Nhem",
    "nationalId": "0944542869",
    "gender": "MALE",
    "dateOfBirth": "1985-04-07",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 334 219",
    "emergencyContactName": "Nhem Vanna (Family)",
    "emergencyContactMobile": "+855 89 207 913",
    "addressLine1": "House #48, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-02-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 251,
    "overtimeHourlyRate": 2.35,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-53",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-02-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-53",
        "contractType": "UDC",
        "fromDate": "2018-02-08",
        "toDate": "2030-12-31",
        "basicSalary": 251,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-53",
        "effectiveDate": "2018-02-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 251,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-53",
        "bankName": "Wing Bank",
        "accountNo": "000870764",
        "accountName": "NHEM MAKARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-53",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0944542869.pdf",
        "uploadedAt": "2018-02-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-53",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-02-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-054",
    "empCode": "EMP-00154",
    "badgeNo": "10054",
    "firstName": "Sovanna",
    "lastName": "Ung",
    "firstNameEn": "Sovanna",
    "lastNameEn": "Ung",
    "nationalId": "0914938359",
    "gender": "FEMALE",
    "dateOfBirth": "1989-08-27",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 268 721",
    "emergencyContactName": "Ung Sophalla (Family)",
    "emergencyContactMobile": "+855 89 833 149",
    "addressLine1": "House #47, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-12-01",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 256,
    "overtimeHourlyRate": 2.4,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-54",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-12-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-54",
        "contractType": "FDC",
        "fromDate": "2026-12-01",
        "toDate": "2027-12-31",
        "basicSalary": 256,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-54",
        "effectiveDate": "2026-12-01",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 256,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-54",
        "bankName": "Wing Bank",
        "accountNo": "000702024",
        "accountName": "UNG SOVANNA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-54",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0914938359.pdf",
        "uploadedAt": "2026-12-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-54",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-12-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-055",
    "empCode": "EMP-00155",
    "badgeNo": "10055",
    "firstName": "Sinath",
    "lastName": "Chhum",
    "firstNameEn": "Sinath",
    "lastNameEn": "Chhum",
    "nationalId": "0974154676",
    "gender": "FEMALE",
    "dateOfBirth": "1999-11-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 429 263",
    "emergencyContactName": "Chhum Sambo (Family)",
    "emergencyContactMobile": "+855 89 131 205",
    "addressLine1": "House #110, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-01-10",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 345,
    "overtimeHourlyRate": 3.23,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-55",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2020-01-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-55",
        "contractType": "FDC",
        "fromDate": "2020-01-10",
        "toDate": "2027-12-31",
        "basicSalary": 345,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-55",
        "effectiveDate": "2020-01-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 345,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-55",
        "bankName": "Sathapana Bank",
        "accountNo": "000504888",
        "accountName": "CHHUM SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-55",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0974154676.pdf",
        "uploadedAt": "2020-01-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-55",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-01-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-056",
    "empCode": "EMP-00156",
    "badgeNo": "10056",
    "firstName": "Sreyneang",
    "lastName": "Rath",
    "firstNameEn": "Sreyneang",
    "lastNameEn": "Rath",
    "nationalId": "0962467500",
    "gender": "FEMALE",
    "dateOfBirth": "1987-01-12",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 671 456",
    "emergencyContactName": "Rath Chanthy (Family)",
    "emergencyContactMobile": "+855 89 274 253",
    "addressLine1": "House #111, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-05-18",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 227,
    "overtimeHourlyRate": 2.13,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-56",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2019-05-18",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-56",
        "contractType": "UDC",
        "fromDate": "2019-05-18",
        "toDate": "2030-12-31",
        "basicSalary": 227,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-56",
        "effectiveDate": "2019-05-18",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 227,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-56",
        "bankName": "Sathapana Bank",
        "accountNo": "000364282",
        "accountName": "RATH SREYNEANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-56",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0962467500.pdf",
        "uploadedAt": "2019-05-18",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-56",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-05-18T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-057",
    "empCode": "EMP-00157",
    "badgeNo": "10057",
    "firstName": "Kanha",
    "lastName": "Vong",
    "firstNameEn": "Kanha",
    "lastNameEn": "Vong",
    "nationalId": "0962391277",
    "gender": "FEMALE",
    "dateOfBirth": "1993-10-21",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 668 453",
    "emergencyContactName": "Vong Chanthy (Family)",
    "emergencyContactMobile": "+855 89 836 382",
    "addressLine1": "House #254, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-06-07",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 248,
    "overtimeHourlyRate": 2.33,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-57",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2025-06-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-57",
        "contractType": "UDC",
        "fromDate": "2025-06-07",
        "toDate": "2030-12-31",
        "basicSalary": 248,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-57",
        "effectiveDate": "2025-06-07",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 248,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-57",
        "bankName": "Sathapana Bank",
        "accountNo": "000135686",
        "accountName": "VONG KANHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-57",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0962391277.pdf",
        "uploadedAt": "2025-06-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-57",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-06-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-058",
    "empCode": "EMP-00158",
    "badgeNo": "10058",
    "firstName": "Samnang",
    "lastName": "Kim",
    "firstNameEn": "Samnang",
    "lastNameEn": "Kim",
    "nationalId": "0946003311",
    "gender": "MALE",
    "dateOfBirth": "1999-07-26",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 398 874",
    "emergencyContactName": "Kim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 192 997",
    "addressLine1": "House #115, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-04-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 363,
    "overtimeHourlyRate": 3.4,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-58",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2019-04-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-58",
        "contractType": "UDC",
        "fromDate": "2019-04-10",
        "toDate": "2030-12-31",
        "basicSalary": 363,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-58",
        "effectiveDate": "2019-04-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 363,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-58",
        "bankName": "Wing Bank",
        "accountNo": "000312409",
        "accountName": "KIM SAMNANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-58",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0946003311.pdf",
        "uploadedAt": "2019-04-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-58",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-04-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-059",
    "empCode": "EMP-00159",
    "badgeNo": "10059",
    "firstName": "Muny",
    "lastName": "Chan",
    "firstNameEn": "Muny",
    "lastNameEn": "Chan",
    "nationalId": "0914033506",
    "gender": "MALE",
    "dateOfBirth": "1995-04-01",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 801 600",
    "emergencyContactName": "Chan Sophalla (Family)",
    "emergencyContactMobile": "+855 89 163 740",
    "addressLine1": "House #187, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-02-09",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 435,
    "overtimeHourlyRate": 4.08,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-59",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2023-02-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-59",
        "contractType": "UDC",
        "fromDate": "2023-02-09",
        "toDate": "2030-12-31",
        "basicSalary": 435,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-59",
        "effectiveDate": "2023-02-09",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 435,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-59",
        "bankName": "ABA Bank",
        "accountNo": "000311657",
        "accountName": "CHAN MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-59",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0914033506.pdf",
        "uploadedAt": "2023-02-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-59",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-02-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-060",
    "empCode": "EMP-00160",
    "badgeNo": "10060",
    "firstName": "Muny",
    "lastName": "Hok",
    "firstNameEn": "Muny",
    "lastNameEn": "Hok",
    "nationalId": "0944092391",
    "gender": "MALE",
    "dateOfBirth": "2002-11-17",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 223 830",
    "emergencyContactName": "Hok Sambo (Family)",
    "emergencyContactMobile": "+855 89 224 370",
    "addressLine1": "House #72, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-07-18",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 249,
    "overtimeHourlyRate": 2.33,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-60",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2023-07-18",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-60",
        "contractType": "UDC",
        "fromDate": "2023-07-18",
        "toDate": "2030-12-31",
        "basicSalary": 249,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-60",
        "effectiveDate": "2023-07-18",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 249,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-60",
        "bankName": "ACLEDA Bank",
        "accountNo": "000543205",
        "accountName": "HOK MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-60",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0944092391.pdf",
        "uploadedAt": "2023-07-18",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-60",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-07-18T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-061",
    "empCode": "EMP-00161",
    "badgeNo": "10061",
    "firstName": "Channthea",
    "lastName": "Seng",
    "firstNameEn": "Channthea",
    "lastNameEn": "Seng",
    "nationalId": "0937864137",
    "gender": "FEMALE",
    "dateOfBirth": "1993-04-15",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 415 868",
    "emergencyContactName": "Seng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 393 532",
    "addressLine1": "House #235, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-02-02",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 384,
    "overtimeHourlyRate": 3.6,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-61",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2018-02-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-61",
        "contractType": "UDC",
        "fromDate": "2018-02-02",
        "toDate": "2030-12-31",
        "basicSalary": 384,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-61",
        "effectiveDate": "2018-02-02",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 384,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-61",
        "bankName": "Canadia Bank",
        "accountNo": "000553529",
        "accountName": "SENG CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-61",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0937864137.pdf",
        "uploadedAt": "2018-02-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-61",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-02-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-062",
    "empCode": "EMP-00162",
    "badgeNo": "10062",
    "firstName": "Leakhena",
    "lastName": "Heng",
    "firstNameEn": "Leakhena",
    "lastNameEn": "Heng",
    "nationalId": "0963222909",
    "gender": "FEMALE",
    "dateOfBirth": "1997-06-28",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 857 374",
    "emergencyContactName": "Heng Chanthy (Family)",
    "emergencyContactMobile": "+855 89 181 571",
    "addressLine1": "House #102, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-10-18",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 343,
    "overtimeHourlyRate": 3.22,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-62",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2021-10-18",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-62",
        "contractType": "UDC",
        "fromDate": "2021-10-18",
        "toDate": "2030-12-31",
        "basicSalary": 343,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-62",
        "effectiveDate": "2021-10-18",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 343,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-62",
        "bankName": "Wing Bank",
        "accountNo": "000856852",
        "accountName": "HENG LEAKHENA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-62",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0963222909.pdf",
        "uploadedAt": "2021-10-18",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-62",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-10-18T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-063",
    "empCode": "EMP-00163",
    "badgeNo": "10063",
    "firstName": "Channthea",
    "lastName": "Chheng",
    "firstNameEn": "Channthea",
    "lastNameEn": "Chheng",
    "nationalId": "0951442906",
    "gender": "FEMALE",
    "dateOfBirth": "2004-07-15",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 862 421",
    "emergencyContactName": "Chheng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 193 222",
    "addressLine1": "House #155, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-01-09",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 364,
    "overtimeHourlyRate": 3.41,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-63",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2025-01-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-63",
        "contractType": "UDC",
        "fromDate": "2025-01-09",
        "toDate": "2030-12-31",
        "basicSalary": 364,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-63",
        "effectiveDate": "2025-01-09",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 364,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-63",
        "bankName": "ACLEDA Bank",
        "accountNo": "000839983",
        "accountName": "CHHENG CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-63",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0951442906.pdf",
        "uploadedAt": "2025-01-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-63",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-01-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-064",
    "empCode": "EMP-00164",
    "badgeNo": "10064",
    "firstName": "Sophal",
    "lastName": "Sin",
    "firstNameEn": "Sophal",
    "lastNameEn": "Sin",
    "nationalId": "0927382031",
    "gender": "MALE",
    "dateOfBirth": "1992-06-26",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 868 835",
    "emergencyContactName": "Sin Vanna (Family)",
    "emergencyContactMobile": "+855 89 885 662",
    "addressLine1": "House #77, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-04-09",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 289,
    "overtimeHourlyRate": 2.71,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-64",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-04-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-64",
        "contractType": "UDC",
        "fromDate": "2023-04-09",
        "toDate": "2030-12-31",
        "basicSalary": 289,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-64",
        "effectiveDate": "2023-04-09",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 289,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-64",
        "bankName": "ACLEDA Bank",
        "accountNo": "000943038",
        "accountName": "SIN SOPHAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-64",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0927382031.pdf",
        "uploadedAt": "2023-04-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-64",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-04-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-065",
    "empCode": "EMP-00165",
    "badgeNo": "10065",
    "firstName": "Sovann",
    "lastName": "Ung",
    "firstNameEn": "Sovann",
    "lastNameEn": "Ung",
    "nationalId": "0911060454",
    "gender": "MALE",
    "dateOfBirth": "1990-07-03",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 601 152",
    "emergencyContactName": "Ung Vanna (Family)",
    "emergencyContactMobile": "+855 89 707 210",
    "addressLine1": "House #239, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-07-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 209,
    "overtimeHourlyRate": 1.96,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-65",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2023-07-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-65",
        "contractType": "UDC",
        "fromDate": "2023-07-25",
        "toDate": "2030-12-31",
        "basicSalary": 209,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-65",
        "effectiveDate": "2023-07-25",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 209,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-65",
        "bankName": "Wing Bank",
        "accountNo": "000308405",
        "accountName": "UNG SOVANN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-65",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0911060454.pdf",
        "uploadedAt": "2023-07-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-65",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-07-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-066",
    "empCode": "EMP-00166",
    "badgeNo": "10066",
    "firstName": "Sreyroth",
    "lastName": "Kim",
    "firstNameEn": "Sreyroth",
    "lastNameEn": "Kim",
    "nationalId": "0976135907",
    "gender": "FEMALE",
    "dateOfBirth": "1991-04-02",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 412 510",
    "emergencyContactName": "Kim Chanthy (Family)",
    "emergencyContactMobile": "+855 89 464 185",
    "addressLine1": "House #53, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-08-02",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 387,
    "overtimeHourlyRate": 3.63,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-66",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-08-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-66",
        "contractType": "UDC",
        "fromDate": "2023-08-02",
        "toDate": "2030-12-31",
        "basicSalary": 387,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-66",
        "effectiveDate": "2023-08-02",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 387,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-66",
        "bankName": "ACLEDA Bank",
        "accountNo": "000294788",
        "accountName": "KIM SREYROTH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-66",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0976135907.pdf",
        "uploadedAt": "2023-08-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-66",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-08-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-067",
    "empCode": "EMP-00167",
    "badgeNo": "10067",
    "firstName": "Chhay",
    "lastName": "Keo",
    "firstNameEn": "Chhay",
    "lastNameEn": "Keo",
    "nationalId": "0978680664",
    "gender": "MALE",
    "dateOfBirth": "1992-01-02",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 200 445",
    "emergencyContactName": "Keo Sambo (Family)",
    "emergencyContactMobile": "+855 89 282 933",
    "addressLine1": "House #137, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-01-21",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 277,
    "overtimeHourlyRate": 2.6,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-67",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-01-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-67",
        "contractType": "UDC",
        "fromDate": "2022-01-21",
        "toDate": "2030-12-31",
        "basicSalary": 277,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-67",
        "effectiveDate": "2022-01-21",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 277,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-67",
        "bankName": "ACLEDA Bank",
        "accountNo": "000185683",
        "accountName": "KEO CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-67",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0978680664.pdf",
        "uploadedAt": "2022-01-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-67",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-01-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-068",
    "empCode": "EMP-00168",
    "badgeNo": "10068",
    "firstName": "Chea",
    "lastName": "Yim",
    "firstNameEn": "Chea",
    "lastNameEn": "Yim",
    "nationalId": "0969108976",
    "gender": "MALE",
    "dateOfBirth": "1986-09-23",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 273 308",
    "emergencyContactName": "Yim Vanna (Family)",
    "emergencyContactMobile": "+855 89 852 998",
    "addressLine1": "House #109, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-03-25",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 348,
    "overtimeHourlyRate": 3.26,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-68",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-03-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-68",
        "contractType": "FDC",
        "fromDate": "2019-03-25",
        "toDate": "2027-12-31",
        "basicSalary": 348,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-68",
        "effectiveDate": "2019-03-25",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 348,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-68",
        "bankName": "Sathapana Bank",
        "accountNo": "000615146",
        "accountName": "YIM CHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-68",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969108976.pdf",
        "uploadedAt": "2019-03-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-68",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-03-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-069",
    "empCode": "EMP-00169",
    "badgeNo": "10069",
    "firstName": "Sophal",
    "lastName": "Chhum",
    "firstNameEn": "Sophal",
    "lastNameEn": "Chhum",
    "nationalId": "0927301329",
    "gender": "MALE",
    "dateOfBirth": "2000-11-28",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 582 943",
    "emergencyContactName": "Chhum Sambo (Family)",
    "emergencyContactMobile": "+855 89 421 366",
    "addressLine1": "House #172, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-09-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 426,
    "overtimeHourlyRate": 3.99,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-69",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-09-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-69",
        "contractType": "UDC",
        "fromDate": "2019-09-14",
        "toDate": "2030-12-31",
        "basicSalary": 426,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-69",
        "effectiveDate": "2019-09-14",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 426,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-69",
        "bankName": "Wing Bank",
        "accountNo": "000543623",
        "accountName": "CHHUM SOPHAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-69",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0927301329.pdf",
        "uploadedAt": "2019-09-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-69",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-09-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-070",
    "empCode": "EMP-00170",
    "badgeNo": "10070",
    "firstName": "Chenda",
    "lastName": "Hok",
    "firstNameEn": "Chenda",
    "lastNameEn": "Hok",
    "nationalId": "0940844858",
    "gender": "FEMALE",
    "dateOfBirth": "1995-02-13",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 800 797",
    "emergencyContactName": "Hok Chanthy (Family)",
    "emergencyContactMobile": "+855 89 485 371",
    "addressLine1": "House #126, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-07-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 269,
    "overtimeHourlyRate": 2.52,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-70",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-07-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-70",
        "contractType": "UDC",
        "fromDate": "2025-07-26",
        "toDate": "2030-12-31",
        "basicSalary": 269,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-70",
        "effectiveDate": "2025-07-26",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 269,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-70",
        "bankName": "Canadia Bank",
        "accountNo": "000526460",
        "accountName": "HOK CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-70",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0940844858.pdf",
        "uploadedAt": "2025-07-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-70",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-07-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-071",
    "empCode": "EMP-00171",
    "badgeNo": "10071",
    "firstName": "Chenda",
    "lastName": "Long",
    "firstNameEn": "Chenda",
    "lastNameEn": "Long",
    "nationalId": "0930327749",
    "gender": "FEMALE",
    "dateOfBirth": "2001-03-19",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 267 634",
    "emergencyContactName": "Long Chanthy (Family)",
    "emergencyContactMobile": "+855 89 578 808",
    "addressLine1": "House #24, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-11-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 307,
    "overtimeHourlyRate": 2.88,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-71",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-11-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-71",
        "contractType": "UDC",
        "fromDate": "2018-11-28",
        "toDate": "2030-12-31",
        "basicSalary": 307,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-71",
        "effectiveDate": "2018-11-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 307,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-71",
        "bankName": "ABA Bank",
        "accountNo": "000936075",
        "accountName": "LONG CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-71",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0930327749.pdf",
        "uploadedAt": "2018-11-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-71",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-11-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-072",
    "empCode": "EMP-00172",
    "badgeNo": "10072",
    "firstName": "Sreyroth",
    "lastName": "Seng",
    "firstNameEn": "Sreyroth",
    "lastNameEn": "Seng",
    "nationalId": "0958965598",
    "gender": "FEMALE",
    "dateOfBirth": "1986-07-02",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 940 207",
    "emergencyContactName": "Seng Chanthy (Family)",
    "emergencyContactMobile": "+855 89 336 867",
    "addressLine1": "House #85, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-09-17",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 305,
    "overtimeHourlyRate": 2.86,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-72",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-09-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-72",
        "contractType": "UDC",
        "fromDate": "2019-09-17",
        "toDate": "2030-12-31",
        "basicSalary": 305,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-72",
        "effectiveDate": "2019-09-17",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Finishing & Labeling",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 305,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-72",
        "bankName": "ABA Bank",
        "accountNo": "000286675",
        "accountName": "SENG SREYROTH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-72",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0958965598.pdf",
        "uploadedAt": "2019-09-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-72",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-09-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-073",
    "empCode": "EMP-00173",
    "badgeNo": "10073",
    "firstName": "Makara",
    "lastName": "Ly",
    "firstNameEn": "Makara",
    "lastNameEn": "Ly",
    "nationalId": "0958919080",
    "gender": "MALE",
    "dateOfBirth": "1998-12-07",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 196 294",
    "emergencyContactName": "Ly Sambo (Family)",
    "emergencyContactMobile": "+855 89 511 162",
    "addressLine1": "House #245, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-09-27",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 396,
    "overtimeHourlyRate": 3.71,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-73",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2025-09-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-73",
        "contractType": "UDC",
        "fromDate": "2025-09-27",
        "toDate": "2030-12-31",
        "basicSalary": 396,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-73",
        "effectiveDate": "2025-09-27",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 396,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-73",
        "bankName": "Sathapana Bank",
        "accountNo": "000120849",
        "accountName": "LY MAKARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-73",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0958919080.pdf",
        "uploadedAt": "2025-09-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-73",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-09-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-074",
    "empCode": "EMP-00174",
    "badgeNo": "10074",
    "firstName": "Navy",
    "lastName": "Kim",
    "firstNameEn": "Navy",
    "lastNameEn": "Kim",
    "nationalId": "0938624812",
    "gender": "FEMALE",
    "dateOfBirth": "2002-07-25",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 306 989",
    "emergencyContactName": "Kim Sambo (Family)",
    "emergencyContactMobile": "+855 89 222 153",
    "addressLine1": "House #39, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-10-11",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 361,
    "overtimeHourlyRate": 3.38,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-74",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2024-10-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-74",
        "contractType": "FDC",
        "fromDate": "2024-10-11",
        "toDate": "2027-12-31",
        "basicSalary": 361,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-74",
        "effectiveDate": "2024-10-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 361,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-74",
        "bankName": "Wing Bank",
        "accountNo": "000303088",
        "accountName": "KIM NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-74",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0938624812.pdf",
        "uploadedAt": "2024-10-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-74",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-10-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-075",
    "empCode": "EMP-00175",
    "badgeNo": "10075",
    "firstName": "Sovanna",
    "lastName": "Ros",
    "firstNameEn": "Sovanna",
    "lastNameEn": "Ros",
    "nationalId": "0919535294",
    "gender": "FEMALE",
    "dateOfBirth": "2000-02-21",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 985 669",
    "emergencyContactName": "Ros Sophalla (Family)",
    "emergencyContactMobile": "+855 89 658 116",
    "addressLine1": "House #65, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-03-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 234,
    "overtimeHourlyRate": 2.19,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-75",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2019-03-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-75",
        "contractType": "UDC",
        "fromDate": "2019-03-25",
        "toDate": "2030-12-31",
        "basicSalary": 234,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-75",
        "effectiveDate": "2019-03-25",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 234,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-75",
        "bankName": "Sathapana Bank",
        "accountNo": "000366033",
        "accountName": "ROS SOVANNA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-75",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0919535294.pdf",
        "uploadedAt": "2019-03-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-75",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-03-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-076",
    "empCode": "EMP-00176",
    "badgeNo": "10076",
    "firstName": "Vandy",
    "lastName": "Vong",
    "firstNameEn": "Vandy",
    "lastNameEn": "Vong",
    "nationalId": "0961930323",
    "gender": "MALE",
    "dateOfBirth": "1987-01-07",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 644 240",
    "emergencyContactName": "Vong Sambo (Family)",
    "emergencyContactMobile": "+855 89 940 219",
    "addressLine1": "House #273, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-03-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 308,
    "overtimeHourlyRate": 2.89,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-76",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-03-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-76",
        "contractType": "UDC",
        "fromDate": "2018-03-06",
        "toDate": "2030-12-31",
        "basicSalary": 308,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-76",
        "effectiveDate": "2018-03-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 308,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-76",
        "bankName": "Wing Bank",
        "accountNo": "000402923",
        "accountName": "VONG VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-76",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0961930323.pdf",
        "uploadedAt": "2018-03-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-76",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-03-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-077",
    "empCode": "EMP-00177",
    "badgeNo": "10077",
    "firstName": "Kolab",
    "lastName": "Ly",
    "firstNameEn": "Kolab",
    "lastNameEn": "Ly",
    "nationalId": "0912362405",
    "gender": "FEMALE",
    "dateOfBirth": "2001-03-26",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 780 808",
    "emergencyContactName": "Ly Sophalla (Family)",
    "emergencyContactMobile": "+855 89 309 600",
    "addressLine1": "House #249, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-09-13",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 254,
    "overtimeHourlyRate": 2.38,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-77",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-09-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-77",
        "contractType": "UDC",
        "fromDate": "2021-09-13",
        "toDate": "2030-12-31",
        "basicSalary": 254,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-77",
        "effectiveDate": "2021-09-13",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 254,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-77",
        "bankName": "Canadia Bank",
        "accountNo": "000514878",
        "accountName": "LY KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-77",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0912362405.pdf",
        "uploadedAt": "2021-09-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-77",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-09-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-078",
    "empCode": "EMP-00178",
    "badgeNo": "10078",
    "firstName": "Bopha",
    "lastName": "Nhem",
    "firstNameEn": "Bopha",
    "lastNameEn": "Nhem",
    "nationalId": "0911601630",
    "gender": "FEMALE",
    "dateOfBirth": "1996-05-06",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 728 928",
    "emergencyContactName": "Nhem Sophalla (Family)",
    "emergencyContactMobile": "+855 89 417 361",
    "addressLine1": "House #239, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-07-17",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 301,
    "overtimeHourlyRate": 2.82,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-78",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-07-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-78",
        "contractType": "FDC",
        "fromDate": "2022-07-17",
        "toDate": "2027-12-31",
        "basicSalary": 301,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-78",
        "effectiveDate": "2022-07-17",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 301,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-78",
        "bankName": "ACLEDA Bank",
        "accountNo": "000520574",
        "accountName": "NHEM BOPHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-78",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0911601630.pdf",
        "uploadedAt": "2022-07-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-78",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-07-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-079",
    "empCode": "EMP-00179",
    "badgeNo": "10079",
    "firstName": "Bopha",
    "lastName": "Lim",
    "firstNameEn": "Bopha",
    "lastNameEn": "Lim",
    "nationalId": "0972683841",
    "gender": "FEMALE",
    "dateOfBirth": "1987-04-20",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 522 149",
    "emergencyContactName": "Lim Sambo (Family)",
    "emergencyContactMobile": "+855 89 537 371",
    "addressLine1": "House #124, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-07-24",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 334,
    "overtimeHourlyRate": 3.13,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-79",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2021-07-24",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-79",
        "contractType": "FDC",
        "fromDate": "2021-07-24",
        "toDate": "2027-12-31",
        "basicSalary": 334,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-79",
        "effectiveDate": "2021-07-24",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 334,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-79",
        "bankName": "Wing Bank",
        "accountNo": "000313206",
        "accountName": "LIM BOPHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-79",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0972683841.pdf",
        "uploadedAt": "2021-07-24",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-79",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-07-24T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-080",
    "empCode": "EMP-00180",
    "badgeNo": "10080",
    "firstName": "Phirun",
    "lastName": "Poeu",
    "firstNameEn": "Phirun",
    "lastNameEn": "Poeu",
    "nationalId": "0990745957",
    "gender": "MALE",
    "dateOfBirth": "1990-07-18",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 570 282",
    "emergencyContactName": "Poeu Vanna (Family)",
    "emergencyContactMobile": "+855 89 420 527",
    "addressLine1": "House #137, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-08-04",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 316,
    "overtimeHourlyRate": 2.96,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-80",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2025-08-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-80",
        "contractType": "FDC",
        "fromDate": "2025-08-04",
        "toDate": "2027-12-31",
        "basicSalary": 316,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-80",
        "effectiveDate": "2025-08-04",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 316,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-80",
        "bankName": "Sathapana Bank",
        "accountNo": "000966577",
        "accountName": "POEU PHIRUN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-80",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0990745957.pdf",
        "uploadedAt": "2025-08-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-80",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-08-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-081",
    "empCode": "EMP-00181",
    "badgeNo": "10081",
    "firstName": "Sinath",
    "lastName": "Ung",
    "firstNameEn": "Sinath",
    "lastNameEn": "Ung",
    "nationalId": "0910553951",
    "gender": "FEMALE",
    "dateOfBirth": "2000-06-13",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 777 354",
    "emergencyContactName": "Ung Sophalla (Family)",
    "emergencyContactMobile": "+855 89 275 925",
    "addressLine1": "House #104, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-10-13",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 391,
    "overtimeHourlyRate": 3.67,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-81",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-10-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-81",
        "contractType": "FDC",
        "fromDate": "2026-10-13",
        "toDate": "2027-12-31",
        "basicSalary": 391,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-81",
        "effectiveDate": "2026-10-13",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 391,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-81",
        "bankName": "Sathapana Bank",
        "accountNo": "000708930",
        "accountName": "UNG SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-81",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0910553951.pdf",
        "uploadedAt": "2026-10-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-81",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-10-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-082",
    "empCode": "EMP-00182",
    "badgeNo": "10082",
    "firstName": "Narith",
    "lastName": "Tep",
    "firstNameEn": "Narith",
    "lastNameEn": "Tep",
    "nationalId": "0969259508",
    "gender": "MALE",
    "dateOfBirth": "1998-10-11",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 875 621",
    "emergencyContactName": "Tep Chanthy (Family)",
    "emergencyContactMobile": "+855 89 271 976",
    "addressLine1": "House #18, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-12-23",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 209,
    "overtimeHourlyRate": 1.96,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-82",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-12-23",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-82",
        "contractType": "FDC",
        "fromDate": "2021-12-23",
        "toDate": "2027-12-31",
        "basicSalary": 209,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-82",
        "effectiveDate": "2021-12-23",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 209,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-82",
        "bankName": "ACLEDA Bank",
        "accountNo": "000117708",
        "accountName": "TEP NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-82",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969259508.pdf",
        "uploadedAt": "2021-12-23",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-82",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-12-23T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-083",
    "empCode": "EMP-00183",
    "badgeNo": "10083",
    "firstName": "Rattana",
    "lastName": "Seng",
    "firstNameEn": "Rattana",
    "lastNameEn": "Seng",
    "nationalId": "0966954061",
    "gender": "MALE",
    "dateOfBirth": "2004-03-20",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 967 578",
    "emergencyContactName": "Seng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 379 535",
    "addressLine1": "House #209, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-05-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 389,
    "overtimeHourlyRate": 3.65,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-83",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-05-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-83",
        "contractType": "UDC",
        "fromDate": "2026-05-10",
        "toDate": "2030-12-31",
        "basicSalary": 389,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-83",
        "effectiveDate": "2026-05-10",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 389,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-83",
        "bankName": "Wing Bank",
        "accountNo": "000320233",
        "accountName": "SENG RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-83",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0966954061.pdf",
        "uploadedAt": "2026-05-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-83",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-05-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-084",
    "empCode": "EMP-00184",
    "badgeNo": "10084",
    "firstName": "Navy",
    "lastName": "Seng",
    "firstNameEn": "Navy",
    "lastNameEn": "Seng",
    "nationalId": "0937877207",
    "gender": "FEMALE",
    "dateOfBirth": "1988-07-23",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 757 908",
    "emergencyContactName": "Seng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 549 236",
    "addressLine1": "House #191, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-08-15",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 252,
    "overtimeHourlyRate": 2.36,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-84",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2025-08-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-84",
        "contractType": "UDC",
        "fromDate": "2025-08-15",
        "toDate": "2030-12-31",
        "basicSalary": 252,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-84",
        "effectiveDate": "2025-08-15",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 252,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-84",
        "bankName": "Canadia Bank",
        "accountNo": "000166174",
        "accountName": "SENG NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-84",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0937877207.pdf",
        "uploadedAt": "2025-08-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-84",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-08-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-085",
    "empCode": "EMP-00185",
    "badgeNo": "10085",
    "firstName": "Muny",
    "lastName": "Chheng",
    "firstNameEn": "Muny",
    "lastNameEn": "Chheng",
    "nationalId": "0989405108",
    "gender": "MALE",
    "dateOfBirth": "2003-01-26",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 638 293",
    "emergencyContactName": "Chheng Vanna (Family)",
    "emergencyContactMobile": "+855 89 276 999",
    "addressLine1": "House #151, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-04-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 414,
    "overtimeHourlyRate": 3.88,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-85",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2021-04-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-85",
        "contractType": "UDC",
        "fromDate": "2021-04-06",
        "toDate": "2030-12-31",
        "basicSalary": 414,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-85",
        "effectiveDate": "2021-04-06",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 414,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-85",
        "bankName": "Canadia Bank",
        "accountNo": "000612584",
        "accountName": "CHHENG MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-85",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0989405108.pdf",
        "uploadedAt": "2021-04-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-85",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-04-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-086",
    "empCode": "EMP-00186",
    "badgeNo": "10086",
    "firstName": "Rattana",
    "lastName": "Rath",
    "firstNameEn": "Rattana",
    "lastNameEn": "Rath",
    "nationalId": "0999228205",
    "gender": "MALE",
    "dateOfBirth": "1985-11-05",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 293 580",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 599 814",
    "addressLine1": "House #218, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-03-20",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 274,
    "overtimeHourlyRate": 2.57,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-86",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-03-20",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-86",
        "contractType": "FDC",
        "fromDate": "2023-03-20",
        "toDate": "2027-12-31",
        "basicSalary": 274,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-86",
        "effectiveDate": "2023-03-20",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 274,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-86",
        "bankName": "Wing Bank",
        "accountNo": "000411138",
        "accountName": "RATH RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-86",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0999228205.pdf",
        "uploadedAt": "2023-03-20",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-86",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-03-20T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-087",
    "empCode": "EMP-00187",
    "badgeNo": "10087",
    "firstName": "Sopheak",
    "lastName": "Kim",
    "firstNameEn": "Sopheak",
    "lastNameEn": "Kim",
    "nationalId": "0967698641",
    "gender": "MALE",
    "dateOfBirth": "1986-12-14",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 469 958",
    "emergencyContactName": "Kim Sambo (Family)",
    "emergencyContactMobile": "+855 89 437 857",
    "addressLine1": "House #35, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-06-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 436,
    "overtimeHourlyRate": 4.09,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-87",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2022-06-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-87",
        "contractType": "UDC",
        "fromDate": "2022-06-01",
        "toDate": "2030-12-31",
        "basicSalary": 436,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-87",
        "effectiveDate": "2022-06-01",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 436,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-87",
        "bankName": "ACLEDA Bank",
        "accountNo": "000580626",
        "accountName": "KIM SOPHEAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-87",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0967698641.pdf",
        "uploadedAt": "2022-06-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-87",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-06-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-088",
    "empCode": "EMP-00188",
    "badgeNo": "10088",
    "firstName": "Narith",
    "lastName": "Lim",
    "firstNameEn": "Narith",
    "lastNameEn": "Lim",
    "nationalId": "0979990781",
    "gender": "MALE",
    "dateOfBirth": "1995-02-10",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 575 623",
    "emergencyContactName": "Lim Vanna (Family)",
    "emergencyContactMobile": "+855 89 723 439",
    "addressLine1": "House #227, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-02-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 325,
    "overtimeHourlyRate": 3.05,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-88",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-02-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-88",
        "contractType": "UDC",
        "fromDate": "2026-02-01",
        "toDate": "2030-12-31",
        "basicSalary": 325,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-88",
        "effectiveDate": "2026-02-01",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 325,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-88",
        "bankName": "Wing Bank",
        "accountNo": "000116147",
        "accountName": "LIM NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-88",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0979990781.pdf",
        "uploadedAt": "2026-02-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-88",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-02-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-089",
    "empCode": "EMP-00189",
    "badgeNo": "10089",
    "firstName": "Sreyneang",
    "lastName": "Meas",
    "firstNameEn": "Sreyneang",
    "lastNameEn": "Meas",
    "nationalId": "0925396553",
    "gender": "FEMALE",
    "dateOfBirth": "2003-12-27",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 747 750",
    "emergencyContactName": "Meas Chanthy (Family)",
    "emergencyContactMobile": "+855 89 875 170",
    "addressLine1": "House #37, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-12-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 304,
    "overtimeHourlyRate": 2.85,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-89",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2023-12-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-89",
        "contractType": "UDC",
        "fromDate": "2023-12-10",
        "toDate": "2030-12-31",
        "basicSalary": 304,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-89",
        "effectiveDate": "2023-12-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 304,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-89",
        "bankName": "ACLEDA Bank",
        "accountNo": "000280111",
        "accountName": "MEAS SREYNEANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-89",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0925396553.pdf",
        "uploadedAt": "2023-12-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-89",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-12-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-090",
    "empCode": "EMP-00190",
    "badgeNo": "10090",
    "firstName": "Veasna",
    "lastName": "Nhem",
    "firstNameEn": "Veasna",
    "lastNameEn": "Nhem",
    "nationalId": "0986712302",
    "gender": "MALE",
    "dateOfBirth": "1986-11-20",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 326 597",
    "emergencyContactName": "Nhem Chanthy (Family)",
    "emergencyContactMobile": "+855 89 320 758",
    "addressLine1": "House #207, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-11-27",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 426,
    "overtimeHourlyRate": 3.99,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-90",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2020-11-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-90",
        "contractType": "UDC",
        "fromDate": "2020-11-27",
        "toDate": "2030-12-31",
        "basicSalary": 426,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-90",
        "effectiveDate": "2020-11-27",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 426,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-90",
        "bankName": "Canadia Bank",
        "accountNo": "000693772",
        "accountName": "NHEM VEASNA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-90",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0986712302.pdf",
        "uploadedAt": "2020-11-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-90",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-11-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-091",
    "empCode": "EMP-00191",
    "badgeNo": "10091",
    "firstName": "Romnea",
    "lastName": "Ly",
    "firstNameEn": "Romnea",
    "lastNameEn": "Ly",
    "nationalId": "0952798547",
    "gender": "FEMALE",
    "dateOfBirth": "1988-07-17",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 146 850",
    "emergencyContactName": "Ly Sophalla (Family)",
    "emergencyContactMobile": "+855 89 478 474",
    "addressLine1": "House #279, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-05-05",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 388,
    "overtimeHourlyRate": 3.64,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-91",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2023-05-05",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-91",
        "contractType": "UDC",
        "fromDate": "2023-05-05",
        "toDate": "2030-12-31",
        "basicSalary": 388,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-91",
        "effectiveDate": "2023-05-05",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 388,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-91",
        "bankName": "Sathapana Bank",
        "accountNo": "000558585",
        "accountName": "LY ROMNEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-91",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0952798547.pdf",
        "uploadedAt": "2023-05-05",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-91",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-05-05T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-092",
    "empCode": "EMP-00192",
    "badgeNo": "10092",
    "firstName": "Visal",
    "lastName": "Long",
    "firstNameEn": "Visal",
    "lastNameEn": "Long",
    "nationalId": "0928485245",
    "gender": "MALE",
    "dateOfBirth": "1995-03-18",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 606 910",
    "emergencyContactName": "Long Sambo (Family)",
    "emergencyContactMobile": "+855 89 123 520",
    "addressLine1": "House #158, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-06-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 299,
    "overtimeHourlyRate": 2.8,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-92",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-06-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-92",
        "contractType": "UDC",
        "fromDate": "2022-06-25",
        "toDate": "2030-12-31",
        "basicSalary": 299,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-92",
        "effectiveDate": "2022-06-25",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 299,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-92",
        "bankName": "ACLEDA Bank",
        "accountNo": "000534529",
        "accountName": "LONG VISAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-92",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0928485245.pdf",
        "uploadedAt": "2022-06-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-92",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-06-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-093",
    "empCode": "EMP-00193",
    "badgeNo": "10093",
    "firstName": "Kosal",
    "lastName": "Ung",
    "firstNameEn": "Kosal",
    "lastNameEn": "Ung",
    "nationalId": "0996590643",
    "gender": "MALE",
    "dateOfBirth": "2004-09-22",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 571 561",
    "emergencyContactName": "Ung Sophalla (Family)",
    "emergencyContactMobile": "+855 89 495 299",
    "addressLine1": "House #277, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-11-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 393,
    "overtimeHourlyRate": 3.68,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-93",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-11-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-93",
        "contractType": "UDC",
        "fromDate": "2019-11-10",
        "toDate": "2030-12-31",
        "basicSalary": 393,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-93",
        "effectiveDate": "2019-11-10",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 393,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-93",
        "bankName": "Canadia Bank",
        "accountNo": "000523809",
        "accountName": "UNG KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-93",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0996590643.pdf",
        "uploadedAt": "2019-11-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-93",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-11-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-094",
    "empCode": "EMP-00194",
    "badgeNo": "10094",
    "firstName": "Kosal",
    "lastName": "Ly",
    "firstNameEn": "Kosal",
    "lastNameEn": "Ly",
    "nationalId": "0919705763",
    "gender": "MALE",
    "dateOfBirth": "2002-01-10",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 292 940",
    "emergencyContactName": "Ly Sambo (Family)",
    "emergencyContactMobile": "+855 89 382 847",
    "addressLine1": "House #218, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-17",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 235,
    "overtimeHourlyRate": 2.2,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-94",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-02-17",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-94",
        "contractType": "UDC",
        "fromDate": "2022-02-17",
        "toDate": "2030-12-31",
        "basicSalary": 235,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-94",
        "effectiveDate": "2022-02-17",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 235,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-94",
        "bankName": "ACLEDA Bank",
        "accountNo": "000635990",
        "accountName": "LY KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-94",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0919705763.pdf",
        "uploadedAt": "2022-02-17",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-94",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-17T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-095",
    "empCode": "EMP-00195",
    "badgeNo": "10095",
    "firstName": "Sophal",
    "lastName": "Sar",
    "firstNameEn": "Sophal",
    "lastNameEn": "Sar",
    "nationalId": "0969924229",
    "gender": "MALE",
    "dateOfBirth": "1996-07-15",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 955 374",
    "emergencyContactName": "Sar Sambo (Family)",
    "emergencyContactMobile": "+855 89 231 785",
    "addressLine1": "House #182, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-02-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 302,
    "overtimeHourlyRate": 2.83,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-95",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-02-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-95",
        "contractType": "UDC",
        "fromDate": "2026-02-16",
        "toDate": "2030-12-31",
        "basicSalary": 302,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-95",
        "effectiveDate": "2026-02-16",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 302,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-95",
        "bankName": "Canadia Bank",
        "accountNo": "000123182",
        "accountName": "SAR SOPHAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-95",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969924229.pdf",
        "uploadedAt": "2026-02-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-95",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-02-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-096",
    "empCode": "EMP-00196",
    "badgeNo": "10096",
    "firstName": "Navy",
    "lastName": "Chea",
    "firstNameEn": "Navy",
    "lastNameEn": "Chea",
    "nationalId": "0959285884",
    "gender": "FEMALE",
    "dateOfBirth": "2005-08-25",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 653 989",
    "emergencyContactName": "Chea Sambo (Family)",
    "emergencyContactMobile": "+855 89 424 602",
    "addressLine1": "House #185, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-09-03",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 424,
    "overtimeHourlyRate": 3.97,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-96",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2025-09-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-96",
        "contractType": "FDC",
        "fromDate": "2025-09-03",
        "toDate": "2027-12-31",
        "basicSalary": 424,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-96",
        "effectiveDate": "2025-09-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 424,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-96",
        "bankName": "ABA Bank",
        "accountNo": "000549743",
        "accountName": "CHEA NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-96",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0959285884.pdf",
        "uploadedAt": "2025-09-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-96",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-09-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-097",
    "empCode": "EMP-00197",
    "badgeNo": "10097",
    "firstName": "Sokha",
    "lastName": "Sar",
    "firstNameEn": "Sokha",
    "lastNameEn": "Sar",
    "nationalId": "0959941170",
    "gender": "FEMALE",
    "dateOfBirth": "1996-05-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 895 411",
    "emergencyContactName": "Sar Sophalla (Family)",
    "emergencyContactMobile": "+855 89 169 600",
    "addressLine1": "House #243, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-04-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 409,
    "overtimeHourlyRate": 3.83,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-97",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-04-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-97",
        "contractType": "UDC",
        "fromDate": "2026-04-28",
        "toDate": "2030-12-31",
        "basicSalary": 409,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-97",
        "effectiveDate": "2026-04-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 409,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-97",
        "bankName": "ABA Bank",
        "accountNo": "000646052",
        "accountName": "SAR SOKHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-97",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0959941170.pdf",
        "uploadedAt": "2026-04-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-97",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-04-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-098",
    "empCode": "EMP-00198",
    "badgeNo": "10098",
    "firstName": "Leakhena",
    "lastName": "Yim",
    "firstNameEn": "Leakhena",
    "lastNameEn": "Yim",
    "nationalId": "0995010894",
    "gender": "FEMALE",
    "dateOfBirth": "1993-01-27",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 132 420",
    "emergencyContactName": "Yim Vanna (Family)",
    "emergencyContactMobile": "+855 89 586 934",
    "addressLine1": "House #263, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-03-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 261,
    "overtimeHourlyRate": 2.45,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-98",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2021-03-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-98",
        "contractType": "UDC",
        "fromDate": "2021-03-01",
        "toDate": "2030-12-31",
        "basicSalary": 261,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-98",
        "effectiveDate": "2021-03-01",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 261,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-98",
        "bankName": "Canadia Bank",
        "accountNo": "000631292",
        "accountName": "YIM LEAKHENA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-98",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0995010894.pdf",
        "uploadedAt": "2021-03-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-98",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-03-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-099",
    "empCode": "EMP-00199",
    "badgeNo": "10099",
    "firstName": "Rithy",
    "lastName": "Phon",
    "firstNameEn": "Rithy",
    "lastNameEn": "Phon",
    "nationalId": "0950537092",
    "gender": "MALE",
    "dateOfBirth": "1996-08-19",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 421 886",
    "emergencyContactName": "Phon Vanna (Family)",
    "emergencyContactMobile": "+855 89 848 381",
    "addressLine1": "House #120, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-01-04",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 400,
    "overtimeHourlyRate": 3.75,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-99",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-01-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-99",
        "contractType": "UDC",
        "fromDate": "2019-01-04",
        "toDate": "2030-12-31",
        "basicSalary": 400,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-99",
        "effectiveDate": "2019-01-04",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 400,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-99",
        "bankName": "ACLEDA Bank",
        "accountNo": "000225167",
        "accountName": "PHON RITHY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-99",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0950537092.pdf",
        "uploadedAt": "2019-01-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-99",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-01-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-100",
    "empCode": "EMP-00200",
    "badgeNo": "10100",
    "firstName": "Kolab",
    "lastName": "Vann",
    "firstNameEn": "Kolab",
    "lastNameEn": "Vann",
    "nationalId": "0987182438",
    "gender": "FEMALE",
    "dateOfBirth": "1991-08-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 193 269",
    "emergencyContactName": "Vann Sambo (Family)",
    "emergencyContactMobile": "+855 89 479 239",
    "addressLine1": "House #261, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-08-07",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 347,
    "overtimeHourlyRate": 3.25,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-100",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-08-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-100",
        "contractType": "UDC",
        "fromDate": "2026-08-07",
        "toDate": "2030-12-31",
        "basicSalary": 347,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-100",
        "effectiveDate": "2026-08-07",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 347,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-100",
        "bankName": "ACLEDA Bank",
        "accountNo": "000220525",
        "accountName": "VANN KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-100",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0987182438.pdf",
        "uploadedAt": "2026-08-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-100",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-08-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-101",
    "empCode": "EMP-00201",
    "badgeNo": "10101",
    "firstName": "Channthea",
    "lastName": "Thach",
    "firstNameEn": "Channthea",
    "lastNameEn": "Thach",
    "nationalId": "0970085500",
    "gender": "FEMALE",
    "dateOfBirth": "1993-05-28",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 949 316",
    "emergencyContactName": "Thach Chanthy (Family)",
    "emergencyContactMobile": "+855 89 444 690",
    "addressLine1": "House #59, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-05-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 286,
    "overtimeHourlyRate": 2.68,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-101",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2018-05-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-101",
        "contractType": "UDC",
        "fromDate": "2018-05-08",
        "toDate": "2030-12-31",
        "basicSalary": 286,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-101",
        "effectiveDate": "2018-05-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 286,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-101",
        "bankName": "Wing Bank",
        "accountNo": "000900449",
        "accountName": "THACH CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-101",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0970085500.pdf",
        "uploadedAt": "2018-05-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-101",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-05-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-102",
    "empCode": "EMP-00202",
    "badgeNo": "10102",
    "firstName": "Vandy",
    "lastName": "Chheng",
    "firstNameEn": "Vandy",
    "lastNameEn": "Chheng",
    "nationalId": "0978388014",
    "gender": "MALE",
    "dateOfBirth": "1988-11-10",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 124 925",
    "emergencyContactName": "Chheng Sambo (Family)",
    "emergencyContactMobile": "+855 89 750 246",
    "addressLine1": "House #214, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-08-10",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 353,
    "overtimeHourlyRate": 3.31,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-102",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-08-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-102",
        "contractType": "FDC",
        "fromDate": "2023-08-10",
        "toDate": "2027-12-31",
        "basicSalary": 353,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-102",
        "effectiveDate": "2023-08-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 353,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-102",
        "bankName": "ABA Bank",
        "accountNo": "000172731",
        "accountName": "CHHENG VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-102",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0978388014.pdf",
        "uploadedAt": "2023-08-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-102",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-08-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-103",
    "empCode": "EMP-00203",
    "badgeNo": "10103",
    "firstName": "Rattana",
    "lastName": "Chhum",
    "firstNameEn": "Rattana",
    "lastNameEn": "Chhum",
    "nationalId": "0962043866",
    "gender": "MALE",
    "dateOfBirth": "1990-07-27",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 462 858",
    "emergencyContactName": "Chhum Sambo (Family)",
    "emergencyContactMobile": "+855 89 539 120",
    "addressLine1": "House #177, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-09-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 347,
    "overtimeHourlyRate": 3.25,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-103",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-09-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-103",
        "contractType": "UDC",
        "fromDate": "2023-09-08",
        "toDate": "2030-12-31",
        "basicSalary": 347,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-103",
        "effectiveDate": "2023-09-08",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Packing Line B",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 347,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-103",
        "bankName": "Wing Bank",
        "accountNo": "000197853",
        "accountName": "CHHUM RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-103",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0962043866.pdf",
        "uploadedAt": "2023-09-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-103",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-09-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-104",
    "empCode": "EMP-00204",
    "badgeNo": "10104",
    "firstName": "Narith",
    "lastName": "Sin",
    "firstNameEn": "Narith",
    "lastNameEn": "Sin",
    "nationalId": "0939862918",
    "gender": "MALE",
    "dateOfBirth": "1986-01-28",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 649 635",
    "emergencyContactName": "Sin Chanthy (Family)",
    "emergencyContactMobile": "+855 89 149 873",
    "addressLine1": "House #99, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-08-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 326,
    "overtimeHourlyRate": 3.06,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-104",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-08-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-104",
        "contractType": "UDC",
        "fromDate": "2018-08-03",
        "toDate": "2030-12-31",
        "basicSalary": 326,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-104",
        "effectiveDate": "2018-08-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 326,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-104",
        "bankName": "Canadia Bank",
        "accountNo": "000519402",
        "accountName": "SIN NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-104",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0939862918.pdf",
        "uploadedAt": "2018-08-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-104",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-08-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-105",
    "empCode": "EMP-00205",
    "badgeNo": "10105",
    "firstName": "Monorom",
    "lastName": "Vann",
    "firstNameEn": "Monorom",
    "lastNameEn": "Vann",
    "nationalId": "0944350552",
    "gender": "MALE",
    "dateOfBirth": "2004-01-17",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 731 230",
    "emergencyContactName": "Vann Chanthy (Family)",
    "emergencyContactMobile": "+855 89 929 551",
    "addressLine1": "House #201, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-03-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 258,
    "overtimeHourlyRate": 2.42,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-105",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2026-03-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-105",
        "contractType": "UDC",
        "fromDate": "2026-03-08",
        "toDate": "2030-12-31",
        "basicSalary": 258,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-105",
        "effectiveDate": "2026-03-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 258,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-105",
        "bankName": "Sathapana Bank",
        "accountNo": "000344723",
        "accountName": "VANN MONOROM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-105",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0944350552.pdf",
        "uploadedAt": "2026-03-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-105",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-03-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-106",
    "empCode": "EMP-00206",
    "badgeNo": "10106",
    "firstName": "Rithy",
    "lastName": "Nhem",
    "firstNameEn": "Rithy",
    "lastNameEn": "Nhem",
    "nationalId": "0985075636",
    "gender": "MALE",
    "dateOfBirth": "1992-05-10",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 188 575",
    "emergencyContactName": "Nhem Vanna (Family)",
    "emergencyContactMobile": "+855 89 876 859",
    "addressLine1": "House #111, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-05-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 428,
    "overtimeHourlyRate": 4.01,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-106",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2025-05-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-106",
        "contractType": "UDC",
        "fromDate": "2025-05-10",
        "toDate": "2030-12-31",
        "basicSalary": 428,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-106",
        "effectiveDate": "2025-05-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 428,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-106",
        "bankName": "Sathapana Bank",
        "accountNo": "000526618",
        "accountName": "NHEM RITHY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-106",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0985075636.pdf",
        "uploadedAt": "2025-05-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-106",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-05-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-107",
    "empCode": "EMP-00207",
    "badgeNo": "10107",
    "firstName": "Rattana",
    "lastName": "Seng",
    "firstNameEn": "Rattana",
    "lastNameEn": "Seng",
    "nationalId": "0935585412",
    "gender": "MALE",
    "dateOfBirth": "2002-08-07",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 435 851",
    "emergencyContactName": "Seng Vanna (Family)",
    "emergencyContactMobile": "+855 89 798 923",
    "addressLine1": "House #123, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-11-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 388,
    "overtimeHourlyRate": 3.64,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-107",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-11-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-107",
        "contractType": "UDC",
        "fromDate": "2018-11-08",
        "toDate": "2030-12-31",
        "basicSalary": 388,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-107",
        "effectiveDate": "2018-11-08",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 388,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-107",
        "bankName": "ACLEDA Bank",
        "accountNo": "000793617",
        "accountName": "SENG RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-107",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0935585412.pdf",
        "uploadedAt": "2018-11-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-107",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-11-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-108",
    "empCode": "EMP-00208",
    "badgeNo": "10108",
    "firstName": "Chanthea",
    "lastName": "Ung",
    "firstNameEn": "Chanthea",
    "lastNameEn": "Ung",
    "nationalId": "0925305380",
    "gender": "FEMALE",
    "dateOfBirth": "1989-06-08",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 682 149",
    "emergencyContactName": "Ung Sophalla (Family)",
    "emergencyContactMobile": "+855 89 260 557",
    "addressLine1": "House #251, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-12-06",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 345,
    "overtimeHourlyRate": 3.23,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-108",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-12-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-108",
        "contractType": "FDC",
        "fromDate": "2026-12-06",
        "toDate": "2027-12-31",
        "basicSalary": 345,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-108",
        "effectiveDate": "2026-12-06",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 345,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-108",
        "bankName": "Canadia Bank",
        "accountNo": "000238086",
        "accountName": "UNG CHANTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-108",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0925305380.pdf",
        "uploadedAt": "2026-12-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-108",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-12-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-109",
    "empCode": "EMP-00209",
    "badgeNo": "10109",
    "firstName": "Sinath",
    "lastName": "Lim",
    "firstNameEn": "Sinath",
    "lastNameEn": "Lim",
    "nationalId": "0947277612",
    "gender": "FEMALE",
    "dateOfBirth": "1995-03-16",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 191 382",
    "emergencyContactName": "Lim Chanthy (Family)",
    "emergencyContactMobile": "+855 89 272 443",
    "addressLine1": "House #64, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-04-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 210,
    "overtimeHourlyRate": 1.97,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-109",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-04-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-109",
        "contractType": "UDC",
        "fromDate": "2022-04-14",
        "toDate": "2030-12-31",
        "basicSalary": 210,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-109",
        "effectiveDate": "2022-04-14",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 210,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-109",
        "bankName": "ABA Bank",
        "accountNo": "000257440",
        "accountName": "LIM SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-109",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0947277612.pdf",
        "uploadedAt": "2022-04-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-109",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-04-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-110",
    "empCode": "EMP-00210",
    "badgeNo": "10110",
    "firstName": "Sreyneang",
    "lastName": "Ung",
    "firstNameEn": "Sreyneang",
    "lastNameEn": "Ung",
    "nationalId": "0996731829",
    "gender": "FEMALE",
    "dateOfBirth": "1995-08-13",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 898 690",
    "emergencyContactName": "Ung Chanthy (Family)",
    "emergencyContactMobile": "+855 89 631 324",
    "addressLine1": "House #92, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-12-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 333,
    "overtimeHourlyRate": 3.12,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-110",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2025-12-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-110",
        "contractType": "UDC",
        "fromDate": "2025-12-26",
        "toDate": "2030-12-31",
        "basicSalary": 333,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-110",
        "effectiveDate": "2025-12-26",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 333,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-110",
        "bankName": "Sathapana Bank",
        "accountNo": "000725115",
        "accountName": "UNG SREYNEANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-110",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0996731829.pdf",
        "uploadedAt": "2025-12-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-110",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-12-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-111",
    "empCode": "EMP-00211",
    "badgeNo": "10111",
    "firstName": "Visal",
    "lastName": "Chan",
    "firstNameEn": "Visal",
    "lastNameEn": "Chan",
    "nationalId": "0969978789",
    "gender": "MALE",
    "dateOfBirth": "2000-01-20",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 494 411",
    "emergencyContactName": "Chan Sambo (Family)",
    "emergencyContactMobile": "+855 89 559 708",
    "addressLine1": "House #243, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-04-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 346,
    "overtimeHourlyRate": 3.24,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-111",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2019-04-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-111",
        "contractType": "UDC",
        "fromDate": "2019-04-03",
        "toDate": "2030-12-31",
        "basicSalary": 346,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-111",
        "effectiveDate": "2019-04-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 346,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-111",
        "bankName": "ACLEDA Bank",
        "accountNo": "000352318",
        "accountName": "CHAN VISAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-111",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969978789.pdf",
        "uploadedAt": "2019-04-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-111",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-04-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-112",
    "empCode": "EMP-00212",
    "badgeNo": "10112",
    "firstName": "Sambath",
    "lastName": "Yim",
    "firstNameEn": "Sambath",
    "lastNameEn": "Yim",
    "nationalId": "0977680691",
    "gender": "MALE",
    "dateOfBirth": "2003-11-25",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 819 487",
    "emergencyContactName": "Yim Vanna (Family)",
    "emergencyContactMobile": "+855 89 284 546",
    "addressLine1": "House #138, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-08-24",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 306,
    "overtimeHourlyRate": 2.87,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-112",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-08-24",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-112",
        "contractType": "UDC",
        "fromDate": "2019-08-24",
        "toDate": "2030-12-31",
        "basicSalary": 306,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-112",
        "effectiveDate": "2019-08-24",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 306,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-112",
        "bankName": "ACLEDA Bank",
        "accountNo": "000450407",
        "accountName": "YIM SAMBATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-112",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0977680691.pdf",
        "uploadedAt": "2019-08-24",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-112",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-08-24T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-113",
    "empCode": "EMP-00213",
    "badgeNo": "10113",
    "firstName": "Sovann",
    "lastName": "Sar",
    "firstNameEn": "Sovann",
    "lastNameEn": "Sar",
    "nationalId": "0971604956",
    "gender": "MALE",
    "dateOfBirth": "1993-02-11",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 935 900",
    "emergencyContactName": "Sar Sambo (Family)",
    "emergencyContactMobile": "+855 89 363 503",
    "addressLine1": "House #60, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-08-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 346,
    "overtimeHourlyRate": 3.24,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-113",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-08-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-113",
        "contractType": "UDC",
        "fromDate": "2022-08-16",
        "toDate": "2030-12-31",
        "basicSalary": 346,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-113",
        "effectiveDate": "2022-08-16",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 346,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-113",
        "bankName": "ACLEDA Bank",
        "accountNo": "000196524",
        "accountName": "SAR SOVANN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-113",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0971604956.pdf",
        "uploadedAt": "2022-08-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-113",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-08-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-114",
    "empCode": "EMP-00214",
    "badgeNo": "10114",
    "firstName": "Kolab",
    "lastName": "Chhum",
    "firstNameEn": "Kolab",
    "lastNameEn": "Chhum",
    "nationalId": "0977935736",
    "gender": "FEMALE",
    "dateOfBirth": "1992-04-04",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 525 783",
    "emergencyContactName": "Chhum Sophalla (Family)",
    "emergencyContactMobile": "+855 89 121 578",
    "addressLine1": "House #269, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-09-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 334,
    "overtimeHourlyRate": 3.13,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-114",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2025-09-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-114",
        "contractType": "UDC",
        "fromDate": "2025-09-06",
        "toDate": "2030-12-31",
        "basicSalary": 334,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-114",
        "effectiveDate": "2025-09-06",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 334,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-114",
        "bankName": "Wing Bank",
        "accountNo": "000892773",
        "accountName": "CHHUM KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-114",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0977935736.pdf",
        "uploadedAt": "2025-09-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-114",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-09-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-115",
    "empCode": "EMP-00215",
    "badgeNo": "10115",
    "firstName": "Chantou",
    "lastName": "Lim",
    "firstNameEn": "Chantou",
    "lastNameEn": "Lim",
    "nationalId": "0998884978",
    "gender": "FEMALE",
    "dateOfBirth": "1991-11-24",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 843 795",
    "emergencyContactName": "Lim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 433 214",
    "addressLine1": "House #237, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-08-08",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 301,
    "overtimeHourlyRate": 2.82,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-115",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2019-08-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-115",
        "contractType": "FDC",
        "fromDate": "2019-08-08",
        "toDate": "2027-12-31",
        "basicSalary": 301,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-115",
        "effectiveDate": "2019-08-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 301,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-115",
        "bankName": "Canadia Bank",
        "accountNo": "000889126",
        "accountName": "LIM CHANTOU",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-115",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0998884978.pdf",
        "uploadedAt": "2019-08-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-115",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-08-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-116",
    "empCode": "EMP-00216",
    "badgeNo": "10116",
    "firstName": "Sambath",
    "lastName": "Kim",
    "firstNameEn": "Sambath",
    "lastNameEn": "Kim",
    "nationalId": "0965740298",
    "gender": "MALE",
    "dateOfBirth": "1986-01-03",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 501 537",
    "emergencyContactName": "Kim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 174 486",
    "addressLine1": "House #259, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-01-22",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 381,
    "overtimeHourlyRate": 3.57,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-116",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2020-01-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-116",
        "contractType": "FDC",
        "fromDate": "2020-01-22",
        "toDate": "2027-12-31",
        "basicSalary": 381,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-116",
        "effectiveDate": "2020-01-22",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 381,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-116",
        "bankName": "Canadia Bank",
        "accountNo": "000173835",
        "accountName": "KIM SAMBATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-116",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0965740298.pdf",
        "uploadedAt": "2020-01-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-116",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-01-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-117",
    "empCode": "EMP-00217",
    "badgeNo": "10117",
    "firstName": "Phalla",
    "lastName": "Lim",
    "firstNameEn": "Phalla",
    "lastNameEn": "Lim",
    "nationalId": "0983293260",
    "gender": "FEMALE",
    "dateOfBirth": "2003-02-19",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 239 411",
    "emergencyContactName": "Lim Sambo (Family)",
    "emergencyContactMobile": "+855 89 852 757",
    "addressLine1": "House #17, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-11-09",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 432,
    "overtimeHourlyRate": 4.05,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-117",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-11-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-117",
        "contractType": "FDC",
        "fromDate": "2026-11-09",
        "toDate": "2027-12-31",
        "basicSalary": 432,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-117",
        "effectiveDate": "2026-11-09",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 432,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-117",
        "bankName": "Wing Bank",
        "accountNo": "000366005",
        "accountName": "LIM PHALLA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-117",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0983293260.pdf",
        "uploadedAt": "2026-11-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-117",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-11-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-118",
    "empCode": "EMP-00218",
    "badgeNo": "10118",
    "firstName": "Romnea",
    "lastName": "Vong",
    "firstNameEn": "Romnea",
    "lastNameEn": "Vong",
    "nationalId": "0983974314",
    "gender": "FEMALE",
    "dateOfBirth": "1994-11-28",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 404 114",
    "emergencyContactName": "Vong Chanthy (Family)",
    "emergencyContactMobile": "+855 89 458 271",
    "addressLine1": "House #63, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-01-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 300,
    "overtimeHourlyRate": 2.81,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-118",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-01-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-118",
        "contractType": "UDC",
        "fromDate": "2026-01-16",
        "toDate": "2030-12-31",
        "basicSalary": 300,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-118",
        "effectiveDate": "2026-01-16",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 300,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-118",
        "bankName": "Canadia Bank",
        "accountNo": "000544325",
        "accountName": "VONG ROMNEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-118",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0983974314.pdf",
        "uploadedAt": "2026-01-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-118",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-01-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-119",
    "empCode": "EMP-00219",
    "badgeNo": "10119",
    "firstName": "Bopha",
    "lastName": "Ros",
    "firstNameEn": "Bopha",
    "lastNameEn": "Ros",
    "nationalId": "0968548311",
    "gender": "FEMALE",
    "dateOfBirth": "1992-09-14",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 445 145",
    "emergencyContactName": "Ros Sambo (Family)",
    "emergencyContactMobile": "+855 89 881 712",
    "addressLine1": "House #261, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-04-12",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 346,
    "overtimeHourlyRate": 3.24,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-119",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-04-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-119",
        "contractType": "FDC",
        "fromDate": "2023-04-12",
        "toDate": "2027-12-31",
        "basicSalary": 346,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-119",
        "effectiveDate": "2023-04-12",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 346,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-119",
        "bankName": "ACLEDA Bank",
        "accountNo": "000974416",
        "accountName": "ROS BOPHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-119",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0968548311.pdf",
        "uploadedAt": "2023-04-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-119",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-04-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-120",
    "empCode": "EMP-00220",
    "badgeNo": "10120",
    "firstName": "Sreymom",
    "lastName": "Vong",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Vong",
    "nationalId": "0963291069",
    "gender": "FEMALE",
    "dateOfBirth": "1990-11-05",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 404 446",
    "emergencyContactName": "Vong Sambo (Family)",
    "emergencyContactMobile": "+855 89 686 789",
    "addressLine1": "House #79, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-12-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 393,
    "overtimeHourlyRate": 3.68,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-120",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2024-12-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-120",
        "contractType": "UDC",
        "fromDate": "2024-12-06",
        "toDate": "2030-12-31",
        "basicSalary": 393,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-120",
        "effectiveDate": "2024-12-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Packing Line B",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 393,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-120",
        "bankName": "ACLEDA Bank",
        "accountNo": "000793061",
        "accountName": "VONG SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-120",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0963291069.pdf",
        "uploadedAt": "2024-12-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-120",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-12-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-121",
    "empCode": "EMP-00221",
    "badgeNo": "10121",
    "firstName": "Visal",
    "lastName": "Seng",
    "firstNameEn": "Visal",
    "lastNameEn": "Seng",
    "nationalId": "0945179113",
    "gender": "MALE",
    "dateOfBirth": "1995-03-05",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 393 312",
    "emergencyContactName": "Seng Vanna (Family)",
    "emergencyContactMobile": "+855 89 931 553",
    "addressLine1": "House #91, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-11-11",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 244,
    "overtimeHourlyRate": 2.29,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-121",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2020-11-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-121",
        "contractType": "FDC",
        "fromDate": "2020-11-11",
        "toDate": "2027-12-31",
        "basicSalary": 244,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-121",
        "effectiveDate": "2020-11-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 244,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-121",
        "bankName": "ACLEDA Bank",
        "accountNo": "000525112",
        "accountName": "SENG VISAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-121",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0945179113.pdf",
        "uploadedAt": "2020-11-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-121",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-11-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-122",
    "empCode": "EMP-00222",
    "badgeNo": "10122",
    "firstName": "Muny",
    "lastName": "Sam",
    "firstNameEn": "Muny",
    "lastNameEn": "Sam",
    "nationalId": "0990470436",
    "gender": "MALE",
    "dateOfBirth": "2004-06-13",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 391 589",
    "emergencyContactName": "Sam Sophalla (Family)",
    "emergencyContactMobile": "+855 89 475 306",
    "addressLine1": "House #31, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-02-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 330,
    "overtimeHourlyRate": 3.09,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-122",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-02-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-122",
        "contractType": "UDC",
        "fromDate": "2026-02-25",
        "toDate": "2030-12-31",
        "basicSalary": 330,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-122",
        "effectiveDate": "2026-02-25",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 330,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-122",
        "bankName": "ABA Bank",
        "accountNo": "000469126",
        "accountName": "SAM MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-122",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0990470436.pdf",
        "uploadedAt": "2026-02-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-122",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-02-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-123",
    "empCode": "EMP-00223",
    "badgeNo": "10123",
    "firstName": "Bopha",
    "lastName": "Thach",
    "firstNameEn": "Bopha",
    "lastNameEn": "Thach",
    "nationalId": "0991993564",
    "gender": "FEMALE",
    "dateOfBirth": "2000-11-27",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 237 304",
    "emergencyContactName": "Thach Chanthy (Family)",
    "emergencyContactMobile": "+855 89 132 726",
    "addressLine1": "House #117, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-06-15",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 252,
    "overtimeHourlyRate": 2.36,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-123",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2025-06-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-123",
        "contractType": "UDC",
        "fromDate": "2025-06-15",
        "toDate": "2030-12-31",
        "basicSalary": 252,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-123",
        "effectiveDate": "2025-06-15",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 252,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-123",
        "bankName": "ABA Bank",
        "accountNo": "000551355",
        "accountName": "THACH BOPHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-123",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0991993564.pdf",
        "uploadedAt": "2025-06-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-123",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-06-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-124",
    "empCode": "EMP-00224",
    "badgeNo": "10124",
    "firstName": "Virak",
    "lastName": "Long",
    "firstNameEn": "Virak",
    "lastNameEn": "Long",
    "nationalId": "0945932411",
    "gender": "MALE",
    "dateOfBirth": "2000-08-03",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 510 217",
    "emergencyContactName": "Long Vanna (Family)",
    "emergencyContactMobile": "+855 89 369 897",
    "addressLine1": "House #171, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-04-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 252,
    "overtimeHourlyRate": 2.36,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-124",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2020-04-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-124",
        "contractType": "UDC",
        "fromDate": "2020-04-16",
        "toDate": "2030-12-31",
        "basicSalary": 252,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-124",
        "effectiveDate": "2020-04-16",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 252,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-124",
        "bankName": "Wing Bank",
        "accountNo": "000298040",
        "accountName": "LONG VIRAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-124",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0945932411.pdf",
        "uploadedAt": "2020-04-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-124",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-04-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-125",
    "empCode": "EMP-00225",
    "badgeNo": "10125",
    "firstName": "Romnea",
    "lastName": "Ung",
    "firstNameEn": "Romnea",
    "lastNameEn": "Ung",
    "nationalId": "0912132417",
    "gender": "FEMALE",
    "dateOfBirth": "1986-02-06",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 822 255",
    "emergencyContactName": "Ung Chanthy (Family)",
    "emergencyContactMobile": "+855 89 438 946",
    "addressLine1": "House #22, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-03-21",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 217,
    "overtimeHourlyRate": 2.03,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-125",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2019-03-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-125",
        "contractType": "UDC",
        "fromDate": "2019-03-21",
        "toDate": "2030-12-31",
        "basicSalary": 217,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-125",
        "effectiveDate": "2019-03-21",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 217,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-125",
        "bankName": "Wing Bank",
        "accountNo": "000805009",
        "accountName": "UNG ROMNEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-125",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0912132417.pdf",
        "uploadedAt": "2019-03-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-125",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-03-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-126",
    "empCode": "EMP-00226",
    "badgeNo": "10126",
    "firstName": "Visal",
    "lastName": "Long",
    "firstNameEn": "Visal",
    "lastNameEn": "Long",
    "nationalId": "0916420883",
    "gender": "MALE",
    "dateOfBirth": "1987-05-14",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 377 835",
    "emergencyContactName": "Long Sophalla (Family)",
    "emergencyContactMobile": "+855 89 774 969",
    "addressLine1": "House #100, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-08-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 269,
    "overtimeHourlyRate": 2.52,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-126",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-08-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-126",
        "contractType": "UDC",
        "fromDate": "2023-08-14",
        "toDate": "2030-12-31",
        "basicSalary": 269,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-126",
        "effectiveDate": "2023-08-14",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 269,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-126",
        "bankName": "Canadia Bank",
        "accountNo": "000317177",
        "accountName": "LONG VISAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-126",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0916420883.pdf",
        "uploadedAt": "2023-08-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-126",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-08-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-127",
    "empCode": "EMP-00227",
    "badgeNo": "10127",
    "firstName": "Navy",
    "lastName": "Long",
    "firstNameEn": "Navy",
    "lastNameEn": "Long",
    "nationalId": "0955299832",
    "gender": "FEMALE",
    "dateOfBirth": "2005-09-25",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 148 273",
    "emergencyContactName": "Long Sambo (Family)",
    "emergencyContactMobile": "+855 89 864 724",
    "addressLine1": "House #106, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-04-21",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 266,
    "overtimeHourlyRate": 2.49,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-127",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-04-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-127",
        "contractType": "UDC",
        "fromDate": "2026-04-21",
        "toDate": "2030-12-31",
        "basicSalary": 266,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-127",
        "effectiveDate": "2026-04-21",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 266,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-127",
        "bankName": "Sathapana Bank",
        "accountNo": "000415803",
        "accountName": "LONG NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-127",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0955299832.pdf",
        "uploadedAt": "2026-04-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-127",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-04-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-128",
    "empCode": "EMP-00228",
    "badgeNo": "10128",
    "firstName": "Navy",
    "lastName": "Vong",
    "firstNameEn": "Navy",
    "lastNameEn": "Vong",
    "nationalId": "0947291571",
    "gender": "FEMALE",
    "dateOfBirth": "1992-02-26",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 983 507",
    "emergencyContactName": "Vong Vanna (Family)",
    "emergencyContactMobile": "+855 89 726 968",
    "addressLine1": "House #178, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-06-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 403,
    "overtimeHourlyRate": 3.78,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-128",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2021-06-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-128",
        "contractType": "UDC",
        "fromDate": "2021-06-16",
        "toDate": "2030-12-31",
        "basicSalary": 403,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-128",
        "effectiveDate": "2021-06-16",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 403,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-128",
        "bankName": "ACLEDA Bank",
        "accountNo": "000155304",
        "accountName": "VONG NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-128",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0947291571.pdf",
        "uploadedAt": "2021-06-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-128",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-06-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-129",
    "empCode": "EMP-00229",
    "badgeNo": "10129",
    "firstName": "Sreyroth",
    "lastName": "Pen",
    "firstNameEn": "Sreyroth",
    "lastNameEn": "Pen",
    "nationalId": "0955607329",
    "gender": "FEMALE",
    "dateOfBirth": "1996-03-04",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 519 572",
    "emergencyContactName": "Pen Chanthy (Family)",
    "emergencyContactMobile": "+855 89 208 994",
    "addressLine1": "House #228, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-02-25",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 428,
    "overtimeHourlyRate": 4.01,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-129",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-02-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-129",
        "contractType": "UDC",
        "fromDate": "2019-02-25",
        "toDate": "2030-12-31",
        "basicSalary": 428,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-129",
        "effectiveDate": "2019-02-25",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 428,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-129",
        "bankName": "Wing Bank",
        "accountNo": "000176794",
        "accountName": "PEN SREYROTH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-129",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0955607329.pdf",
        "uploadedAt": "2019-02-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-129",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-02-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-130",
    "empCode": "EMP-00230",
    "badgeNo": "10130",
    "firstName": "Khemara",
    "lastName": "Chea",
    "firstNameEn": "Khemara",
    "lastNameEn": "Chea",
    "nationalId": "0923532322",
    "gender": "MALE",
    "dateOfBirth": "1988-07-18",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 942 129",
    "emergencyContactName": "Chea Chanthy (Family)",
    "emergencyContactMobile": "+855 89 865 705",
    "addressLine1": "House #166, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-05-12",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 409,
    "overtimeHourlyRate": 3.83,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-130",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2022-05-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-130",
        "contractType": "FDC",
        "fromDate": "2022-05-12",
        "toDate": "2027-12-31",
        "basicSalary": 409,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-130",
        "effectiveDate": "2022-05-12",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 409,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-130",
        "bankName": "ABA Bank",
        "accountNo": "000768674",
        "accountName": "CHEA KHEMARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-130",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0923532322.pdf",
        "uploadedAt": "2022-05-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-130",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-05-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-131",
    "empCode": "EMP-00231",
    "badgeNo": "10131",
    "firstName": "Sreymom",
    "lastName": "Nhem",
    "firstNameEn": "Sreymom",
    "lastNameEn": "Nhem",
    "nationalId": "0993662867",
    "gender": "FEMALE",
    "dateOfBirth": "1987-11-04",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 838 835",
    "emergencyContactName": "Nhem Vanna (Family)",
    "emergencyContactMobile": "+855 89 636 123",
    "addressLine1": "House #188, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-08-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 425,
    "overtimeHourlyRate": 3.98,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-131",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-08-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-131",
        "contractType": "UDC",
        "fromDate": "2018-08-01",
        "toDate": "2030-12-31",
        "basicSalary": 425,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-131",
        "effectiveDate": "2018-08-01",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 425,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-131",
        "bankName": "ABA Bank",
        "accountNo": "000344067",
        "accountName": "NHEM SREYMOM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-131",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0993662867.pdf",
        "uploadedAt": "2018-08-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-131",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-08-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-132",
    "empCode": "EMP-00232",
    "badgeNo": "10132",
    "firstName": "Rithy",
    "lastName": "Khuon",
    "firstNameEn": "Rithy",
    "lastNameEn": "Khuon",
    "nationalId": "0914302047",
    "gender": "MALE",
    "dateOfBirth": "1987-10-04",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 133 868",
    "emergencyContactName": "Khuon Sophalla (Family)",
    "emergencyContactMobile": "+855 89 491 392",
    "addressLine1": "House #62, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-06-05",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 376,
    "overtimeHourlyRate": 3.53,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-132",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2024-06-05",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-132",
        "contractType": "UDC",
        "fromDate": "2024-06-05",
        "toDate": "2030-12-31",
        "basicSalary": 376,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-132",
        "effectiveDate": "2024-06-05",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 376,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-132",
        "bankName": "Canadia Bank",
        "accountNo": "000233007",
        "accountName": "KHUON RITHY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-132",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0914302047.pdf",
        "uploadedAt": "2024-06-05",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-132",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-06-05T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-133",
    "empCode": "EMP-00233",
    "badgeNo": "10133",
    "firstName": "Samnang",
    "lastName": "Ly",
    "firstNameEn": "Samnang",
    "lastNameEn": "Ly",
    "nationalId": "0973613928",
    "gender": "MALE",
    "dateOfBirth": "1999-01-11",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 330 144",
    "emergencyContactName": "Ly Sophalla (Family)",
    "emergencyContactMobile": "+855 89 112 874",
    "addressLine1": "House #18, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-04-13",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 215,
    "overtimeHourlyRate": 2.02,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-133",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-04-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-133",
        "contractType": "UDC",
        "fromDate": "2021-04-13",
        "toDate": "2030-12-31",
        "basicSalary": 215,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-133",
        "effectiveDate": "2021-04-13",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 215,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-133",
        "bankName": "ABA Bank",
        "accountNo": "000776660",
        "accountName": "LY SAMNANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-133",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0973613928.pdf",
        "uploadedAt": "2021-04-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-133",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-04-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-134",
    "empCode": "EMP-00234",
    "badgeNo": "10134",
    "firstName": "Kolab",
    "lastName": "Rath",
    "firstNameEn": "Kolab",
    "lastNameEn": "Rath",
    "nationalId": "0938936976",
    "gender": "FEMALE",
    "dateOfBirth": "2000-10-28",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 390 677",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 384 483",
    "addressLine1": "House #84, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-01-04",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 353,
    "overtimeHourlyRate": 3.31,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-134",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2019-01-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-134",
        "contractType": "UDC",
        "fromDate": "2019-01-04",
        "toDate": "2030-12-31",
        "basicSalary": 353,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-134",
        "effectiveDate": "2019-01-04",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 353,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-134",
        "bankName": "Wing Bank",
        "accountNo": "000848753",
        "accountName": "RATH KOLAB",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-134",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0938936976.pdf",
        "uploadedAt": "2019-01-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-134",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-01-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-135",
    "empCode": "EMP-00235",
    "badgeNo": "10135",
    "firstName": "Narin",
    "lastName": "Seng",
    "firstNameEn": "Narin",
    "lastNameEn": "Seng",
    "nationalId": "0921822214",
    "gender": "FEMALE",
    "dateOfBirth": "1991-02-07",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 747 311",
    "emergencyContactName": "Seng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 137 489",
    "addressLine1": "House #213, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-01-23",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 248,
    "overtimeHourlyRate": 2.33,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-135",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-01-23",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-135",
        "contractType": "UDC",
        "fromDate": "2018-01-23",
        "toDate": "2030-12-31",
        "basicSalary": 248,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-135",
        "effectiveDate": "2018-01-23",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 248,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-135",
        "bankName": "Sathapana Bank",
        "accountNo": "000324255",
        "accountName": "SENG NARIN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-135",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0921822214.pdf",
        "uploadedAt": "2018-01-23",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-135",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-01-23T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-136",
    "empCode": "EMP-00236",
    "badgeNo": "10136",
    "firstName": "Khemara",
    "lastName": "Chhum",
    "firstNameEn": "Khemara",
    "lastNameEn": "Chhum",
    "nationalId": "0945698451",
    "gender": "MALE",
    "dateOfBirth": "2004-12-26",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 213 840",
    "emergencyContactName": "Chhum Vanna (Family)",
    "emergencyContactMobile": "+855 89 610 937",
    "addressLine1": "House #251, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-11-12",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 379,
    "overtimeHourlyRate": 3.55,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-136",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2024-11-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-136",
        "contractType": "UDC",
        "fromDate": "2024-11-12",
        "toDate": "2030-12-31",
        "basicSalary": 379,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-136",
        "effectiveDate": "2024-11-12",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 379,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-136",
        "bankName": "ACLEDA Bank",
        "accountNo": "000836442",
        "accountName": "CHHUM KHEMARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-136",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0945698451.pdf",
        "uploadedAt": "2024-11-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-136",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-11-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-137",
    "empCode": "EMP-00237",
    "badgeNo": "10137",
    "firstName": "Sopheak",
    "lastName": "Chhum",
    "firstNameEn": "Sopheak",
    "lastNameEn": "Chhum",
    "nationalId": "0975015368",
    "gender": "MALE",
    "dateOfBirth": "1995-06-22",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 254 732",
    "emergencyContactName": "Chhum Sophalla (Family)",
    "emergencyContactMobile": "+855 89 451 143",
    "addressLine1": "House #263, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-10-02",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 271,
    "overtimeHourlyRate": 2.54,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-137",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2018-10-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-137",
        "contractType": "UDC",
        "fromDate": "2018-10-02",
        "toDate": "2030-12-31",
        "basicSalary": 271,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-137",
        "effectiveDate": "2018-10-02",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 271,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-137",
        "bankName": "Wing Bank",
        "accountNo": "000566775",
        "accountName": "CHHUM SOPHEAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-137",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0975015368.pdf",
        "uploadedAt": "2018-10-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-137",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-10-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-138",
    "empCode": "EMP-00238",
    "badgeNo": "10138",
    "firstName": "Leakhena",
    "lastName": "Hok",
    "firstNameEn": "Leakhena",
    "lastNameEn": "Hok",
    "nationalId": "0989473268",
    "gender": "FEMALE",
    "dateOfBirth": "1993-05-26",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 845 136",
    "emergencyContactName": "Hok Sophalla (Family)",
    "emergencyContactMobile": "+855 89 443 202",
    "addressLine1": "House #96, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-06-04",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 413,
    "overtimeHourlyRate": 3.87,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-138",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-06-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-138",
        "contractType": "UDC",
        "fromDate": "2018-06-04",
        "toDate": "2030-12-31",
        "basicSalary": 413,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-138",
        "effectiveDate": "2018-06-04",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 413,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-138",
        "bankName": "ABA Bank",
        "accountNo": "000681276",
        "accountName": "HOK LEAKHENA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-138",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0989473268.pdf",
        "uploadedAt": "2018-06-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-138",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-06-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-139",
    "empCode": "EMP-00239",
    "badgeNo": "10139",
    "firstName": "Kosal",
    "lastName": "Chan",
    "firstNameEn": "Kosal",
    "lastNameEn": "Chan",
    "nationalId": "0980907266",
    "gender": "MALE",
    "dateOfBirth": "1995-07-21",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 230 212",
    "emergencyContactName": "Chan Chanthy (Family)",
    "emergencyContactMobile": "+855 89 153 482",
    "addressLine1": "House #66, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-04-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 325,
    "overtimeHourlyRate": 3.05,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-139",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-04-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-139",
        "contractType": "UDC",
        "fromDate": "2018-04-28",
        "toDate": "2030-12-31",
        "basicSalary": 325,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-139",
        "effectiveDate": "2018-04-28",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 325,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-139",
        "bankName": "ACLEDA Bank",
        "accountNo": "000930034",
        "accountName": "CHAN KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-139",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0980907266.pdf",
        "uploadedAt": "2018-04-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-139",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-04-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-140",
    "empCode": "EMP-00240",
    "badgeNo": "10140",
    "firstName": "Kosal",
    "lastName": "Nhek",
    "firstNameEn": "Kosal",
    "lastNameEn": "Nhek",
    "nationalId": "0925184839",
    "gender": "MALE",
    "dateOfBirth": "1998-08-13",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 769 501",
    "emergencyContactName": "Nhek Sambo (Family)",
    "emergencyContactMobile": "+855 89 298 631",
    "addressLine1": "House #215, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-01-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 346,
    "overtimeHourlyRate": 3.24,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-140",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-01-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-140",
        "contractType": "UDC",
        "fromDate": "2023-01-11",
        "toDate": "2030-12-31",
        "basicSalary": 346,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-140",
        "effectiveDate": "2023-01-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 346,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-140",
        "bankName": "Canadia Bank",
        "accountNo": "000678134",
        "accountName": "NHEK KOSAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-140",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0925184839.pdf",
        "uploadedAt": "2023-01-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-140",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-01-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-141",
    "empCode": "EMP-00241",
    "badgeNo": "10141",
    "firstName": "Chea",
    "lastName": "Sam",
    "firstNameEn": "Chea",
    "lastNameEn": "Sam",
    "nationalId": "0973709938",
    "gender": "MALE",
    "dateOfBirth": "1998-09-11",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 701 525",
    "emergencyContactName": "Sam Vanna (Family)",
    "emergencyContactMobile": "+855 89 263 316",
    "addressLine1": "House #263, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-12-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 348,
    "overtimeHourlyRate": 3.26,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-141",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-12-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-141",
        "contractType": "UDC",
        "fromDate": "2026-12-28",
        "toDate": "2030-12-31",
        "basicSalary": 348,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-141",
        "effectiveDate": "2026-12-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 348,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-141",
        "bankName": "ACLEDA Bank",
        "accountNo": "000865587",
        "accountName": "SAM CHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-141",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0973709938.pdf",
        "uploadedAt": "2026-12-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-141",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-12-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-142",
    "empCode": "EMP-00242",
    "badgeNo": "10142",
    "firstName": "Sreyneat",
    "lastName": "Ouk",
    "firstNameEn": "Sreyneat",
    "lastNameEn": "Ouk",
    "nationalId": "0961539270",
    "gender": "FEMALE",
    "dateOfBirth": "1987-04-04",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 641 480",
    "emergencyContactName": "Ouk Sambo (Family)",
    "emergencyContactMobile": "+855 89 760 274",
    "addressLine1": "House #82, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-09-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 269,
    "overtimeHourlyRate": 2.52,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-142",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-09-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-142",
        "contractType": "UDC",
        "fromDate": "2025-09-11",
        "toDate": "2030-12-31",
        "basicSalary": 269,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-142",
        "effectiveDate": "2025-09-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 269,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-142",
        "bankName": "Sathapana Bank",
        "accountNo": "000448876",
        "accountName": "OUK SREYNEAT",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-142",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0961539270.pdf",
        "uploadedAt": "2025-09-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-142",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-09-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-143",
    "empCode": "EMP-00243",
    "badgeNo": "10143",
    "firstName": "Leakhena",
    "lastName": "Ouk",
    "firstNameEn": "Leakhena",
    "lastNameEn": "Ouk",
    "nationalId": "0954657514",
    "gender": "FEMALE",
    "dateOfBirth": "2003-09-20",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 111 835",
    "emergencyContactName": "Ouk Chanthy (Family)",
    "emergencyContactMobile": "+855 89 565 597",
    "addressLine1": "House #190, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-12-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 247,
    "overtimeHourlyRate": 2.32,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-143",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2021-12-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-143",
        "contractType": "UDC",
        "fromDate": "2021-12-06",
        "toDate": "2030-12-31",
        "basicSalary": 247,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-143",
        "effectiveDate": "2021-12-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 247,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-143",
        "bankName": "ABA Bank",
        "accountNo": "000187096",
        "accountName": "OUK LEAKHENA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-143",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0954657514.pdf",
        "uploadedAt": "2021-12-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-143",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-12-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-144",
    "empCode": "EMP-00244",
    "badgeNo": "10144",
    "firstName": "Sinath",
    "lastName": "Thach",
    "firstNameEn": "Sinath",
    "lastNameEn": "Thach",
    "nationalId": "0922059667",
    "gender": "FEMALE",
    "dateOfBirth": "1993-05-24",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 387 663",
    "emergencyContactName": "Thach Sambo (Family)",
    "emergencyContactMobile": "+855 89 977 875",
    "addressLine1": "House #269, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-02-08",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 314,
    "overtimeHourlyRate": 2.94,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-144",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2024-02-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-144",
        "contractType": "FDC",
        "fromDate": "2024-02-08",
        "toDate": "2027-12-31",
        "basicSalary": 314,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-144",
        "effectiveDate": "2024-02-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 314,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-144",
        "bankName": "Canadia Bank",
        "accountNo": "000379888",
        "accountName": "THACH SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-144",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0922059667.pdf",
        "uploadedAt": "2024-02-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-144",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-02-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-145",
    "empCode": "EMP-00245",
    "badgeNo": "10145",
    "firstName": "Narith",
    "lastName": "Kim",
    "firstNameEn": "Narith",
    "lastNameEn": "Kim",
    "nationalId": "0927797732",
    "gender": "MALE",
    "dateOfBirth": "1992-11-24",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 469 346",
    "emergencyContactName": "Kim Sambo (Family)",
    "emergencyContactMobile": "+855 89 676 903",
    "addressLine1": "House #139, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-07-04",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 362,
    "overtimeHourlyRate": 3.39,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-145",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-07-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-145",
        "contractType": "UDC",
        "fromDate": "2026-07-04",
        "toDate": "2030-12-31",
        "basicSalary": 362,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-145",
        "effectiveDate": "2026-07-04",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 362,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-145",
        "bankName": "ABA Bank",
        "accountNo": "000935862",
        "accountName": "KIM NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-145",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0927797732.pdf",
        "uploadedAt": "2026-07-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-145",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-07-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-146",
    "empCode": "EMP-00246",
    "badgeNo": "10146",
    "firstName": "Muny",
    "lastName": "Ung",
    "firstNameEn": "Muny",
    "lastNameEn": "Ung",
    "nationalId": "0941403598",
    "gender": "MALE",
    "dateOfBirth": "1997-12-24",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 623 467",
    "emergencyContactName": "Ung Chanthy (Family)",
    "emergencyContactMobile": "+855 89 499 962",
    "addressLine1": "House #74, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-12-18",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 237,
    "overtimeHourlyRate": 2.22,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-146",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2025-12-18",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-146",
        "contractType": "UDC",
        "fromDate": "2025-12-18",
        "toDate": "2030-12-31",
        "basicSalary": 237,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-146",
        "effectiveDate": "2025-12-18",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 237,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-146",
        "bankName": "Wing Bank",
        "accountNo": "000632355",
        "accountName": "UNG MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-146",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0941403598.pdf",
        "uploadedAt": "2025-12-18",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-146",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-12-18T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-147",
    "empCode": "EMP-00247",
    "badgeNo": "10147",
    "firstName": "Sophea",
    "lastName": "Sar",
    "firstNameEn": "Sophea",
    "lastNameEn": "Sar",
    "nationalId": "0921200247",
    "gender": "FEMALE",
    "dateOfBirth": "1989-01-14",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 579 433",
    "emergencyContactName": "Sar Vanna (Family)",
    "emergencyContactMobile": "+855 89 367 846",
    "addressLine1": "House #91, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-20",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 228,
    "overtimeHourlyRate": 2.14,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-147",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-02-20",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-147",
        "contractType": "UDC",
        "fromDate": "2022-02-20",
        "toDate": "2030-12-31",
        "basicSalary": 228,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-147",
        "effectiveDate": "2022-02-20",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 228,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-147",
        "bankName": "Wing Bank",
        "accountNo": "000355432",
        "accountName": "SAR SOPHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-147",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0921200247.pdf",
        "uploadedAt": "2022-02-20",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-147",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-20T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-148",
    "empCode": "EMP-00248",
    "badgeNo": "10148",
    "firstName": "Chhay",
    "lastName": "Seng",
    "firstNameEn": "Chhay",
    "lastNameEn": "Seng",
    "nationalId": "0985952738",
    "gender": "MALE",
    "dateOfBirth": "1990-05-03",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 180 698",
    "emergencyContactName": "Seng Sophalla (Family)",
    "emergencyContactMobile": "+855 89 376 507",
    "addressLine1": "House #244, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-09-01",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 316,
    "overtimeHourlyRate": 2.96,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-148",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-09-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-148",
        "contractType": "UDC",
        "fromDate": "2018-09-01",
        "toDate": "2030-12-31",
        "basicSalary": 316,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-148",
        "effectiveDate": "2018-09-01",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 316,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-148",
        "bankName": "Sathapana Bank",
        "accountNo": "000908167",
        "accountName": "SENG CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-148",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0985952738.pdf",
        "uploadedAt": "2018-09-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-148",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-09-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-149",
    "empCode": "EMP-00249",
    "badgeNo": "10149",
    "firstName": "Channthea",
    "lastName": "Vong",
    "firstNameEn": "Channthea",
    "lastNameEn": "Vong",
    "nationalId": "0980088400",
    "gender": "FEMALE",
    "dateOfBirth": "1993-06-08",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 751 873",
    "emergencyContactName": "Vong Sambo (Family)",
    "emergencyContactMobile": "+855 89 112 478",
    "addressLine1": "House #175, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-05-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 317,
    "overtimeHourlyRate": 2.97,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-149",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-05-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-149",
        "contractType": "UDC",
        "fromDate": "2019-05-11",
        "toDate": "2030-12-31",
        "basicSalary": 317,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-149",
        "effectiveDate": "2019-05-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 317,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-149",
        "bankName": "Canadia Bank",
        "accountNo": "000452155",
        "accountName": "VONG CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-149",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0980088400.pdf",
        "uploadedAt": "2019-05-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-149",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-05-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-150",
    "empCode": "EMP-00250",
    "badgeNo": "10150",
    "firstName": "Muny",
    "lastName": "Ly",
    "firstNameEn": "Muny",
    "lastNameEn": "Ly",
    "nationalId": "0930858528",
    "gender": "MALE",
    "dateOfBirth": "1985-05-06",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 736 574",
    "emergencyContactName": "Ly Sambo (Family)",
    "emergencyContactMobile": "+855 89 614 484",
    "addressLine1": "House #144, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-05-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 216,
    "overtimeHourlyRate": 2.03,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-150",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-05-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-150",
        "contractType": "UDC",
        "fromDate": "2018-05-14",
        "toDate": "2030-12-31",
        "basicSalary": 216,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-150",
        "effectiveDate": "2018-05-14",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 216,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-150",
        "bankName": "ABA Bank",
        "accountNo": "000285212",
        "accountName": "LY MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-150",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0930858528.pdf",
        "uploadedAt": "2018-05-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-150",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-05-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-151",
    "empCode": "EMP-00251",
    "badgeNo": "10151",
    "firstName": "Chenda",
    "lastName": "Ros",
    "firstNameEn": "Chenda",
    "lastNameEn": "Ros",
    "nationalId": "0925096766",
    "gender": "FEMALE",
    "dateOfBirth": "2002-12-14",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 626 739",
    "emergencyContactName": "Ros Vanna (Family)",
    "emergencyContactMobile": "+855 89 714 600",
    "addressLine1": "House #186, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-05-03",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 435,
    "overtimeHourlyRate": 4.08,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-151",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-05-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-151",
        "contractType": "UDC",
        "fromDate": "2026-05-03",
        "toDate": "2030-12-31",
        "basicSalary": 435,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-151",
        "effectiveDate": "2026-05-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 435,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-151",
        "bankName": "Canadia Bank",
        "accountNo": "000142625",
        "accountName": "ROS CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-151",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0925096766.pdf",
        "uploadedAt": "2026-05-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-151",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-05-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-152",
    "empCode": "EMP-00252",
    "badgeNo": "10152",
    "firstName": "Chhay",
    "lastName": "Sar",
    "firstNameEn": "Chhay",
    "lastNameEn": "Sar",
    "nationalId": "0957877186",
    "gender": "MALE",
    "dateOfBirth": "1993-07-11",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 302 244",
    "emergencyContactName": "Sar Sophalla (Family)",
    "emergencyContactMobile": "+855 89 634 434",
    "addressLine1": "House #114, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-07-11",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 410,
    "overtimeHourlyRate": 3.84,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-152",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-07-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-152",
        "contractType": "FDC",
        "fromDate": "2026-07-11",
        "toDate": "2027-12-31",
        "basicSalary": 410,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-152",
        "effectiveDate": "2026-07-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 410,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-152",
        "bankName": "Canadia Bank",
        "accountNo": "000219996",
        "accountName": "SAR CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-152",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0957877186.pdf",
        "uploadedAt": "2026-07-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-152",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-07-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-153",
    "empCode": "EMP-00253",
    "badgeNo": "10153",
    "firstName": "Navy",
    "lastName": "Ouk",
    "firstNameEn": "Navy",
    "lastNameEn": "Ouk",
    "nationalId": "0964458463",
    "gender": "FEMALE",
    "dateOfBirth": "1992-05-15",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 803 285",
    "emergencyContactName": "Ouk Sambo (Family)",
    "emergencyContactMobile": "+855 89 880 943",
    "addressLine1": "House #44, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-11-20",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 253,
    "overtimeHourlyRate": 2.37,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-153",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2024-11-20",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-153",
        "contractType": "UDC",
        "fromDate": "2024-11-20",
        "toDate": "2030-12-31",
        "basicSalary": 253,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-153",
        "effectiveDate": "2024-11-20",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 253,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-153",
        "bankName": "Wing Bank",
        "accountNo": "000895579",
        "accountName": "OUK NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-153",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0964458463.pdf",
        "uploadedAt": "2024-11-20",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-153",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-11-20T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-154",
    "empCode": "EMP-00254",
    "badgeNo": "10154",
    "firstName": "Kalyan",
    "lastName": "Lim",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Lim",
    "nationalId": "0942672542",
    "gender": "FEMALE",
    "dateOfBirth": "2001-12-22",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 698 249",
    "emergencyContactName": "Lim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 267 965",
    "addressLine1": "House #145, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-04-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 305,
    "overtimeHourlyRate": 2.86,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-154",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2018-04-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-154",
        "contractType": "UDC",
        "fromDate": "2018-04-06",
        "toDate": "2030-12-31",
        "basicSalary": 305,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-154",
        "effectiveDate": "2018-04-06",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 305,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-154",
        "bankName": "Canadia Bank",
        "accountNo": "000989052",
        "accountName": "LIM KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-154",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0942672542.pdf",
        "uploadedAt": "2018-04-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-154",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-04-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-155",
    "empCode": "EMP-00255",
    "badgeNo": "10155",
    "firstName": "Davy",
    "lastName": "Thach",
    "firstNameEn": "Davy",
    "lastNameEn": "Thach",
    "nationalId": "0992364180",
    "gender": "FEMALE",
    "dateOfBirth": "2001-12-20",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 475 601",
    "emergencyContactName": "Thach Sambo (Family)",
    "emergencyContactMobile": "+855 89 432 381",
    "addressLine1": "House #22, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-11-21",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 294,
    "overtimeHourlyRate": 2.76,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-155",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2024-11-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-155",
        "contractType": "FDC",
        "fromDate": "2024-11-21",
        "toDate": "2027-12-31",
        "basicSalary": 294,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-155",
        "effectiveDate": "2024-11-21",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 294,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-155",
        "bankName": "Wing Bank",
        "accountNo": "000191774",
        "accountName": "THACH DAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-155",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0992364180.pdf",
        "uploadedAt": "2024-11-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-155",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-11-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-156",
    "empCode": "EMP-00256",
    "badgeNo": "10156",
    "firstName": "Vannak",
    "lastName": "Phon",
    "firstNameEn": "Vannak",
    "lastNameEn": "Phon",
    "nationalId": "0955386643",
    "gender": "MALE",
    "dateOfBirth": "1985-08-08",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 596 969",
    "emergencyContactName": "Phon Sambo (Family)",
    "emergencyContactMobile": "+855 89 959 758",
    "addressLine1": "House #260, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-10-27",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 257,
    "overtimeHourlyRate": 2.41,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-156",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2020-10-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-156",
        "contractType": "FDC",
        "fromDate": "2020-10-27",
        "toDate": "2027-12-31",
        "basicSalary": 257,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-156",
        "effectiveDate": "2020-10-27",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 257,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-156",
        "bankName": "ABA Bank",
        "accountNo": "000703249",
        "accountName": "PHON VANNAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-156",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0955386643.pdf",
        "uploadedAt": "2020-10-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-156",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-10-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-157",
    "empCode": "EMP-00257",
    "badgeNo": "10157",
    "firstName": "Sinath",
    "lastName": "Chea",
    "firstNameEn": "Sinath",
    "lastNameEn": "Chea",
    "nationalId": "0965995683",
    "gender": "FEMALE",
    "dateOfBirth": "2002-04-04",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 999 430",
    "emergencyContactName": "Chea Sambo (Family)",
    "emergencyContactMobile": "+855 89 167 642",
    "addressLine1": "House #243, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-10-21",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 341,
    "overtimeHourlyRate": 3.2,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-157",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-10-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-157",
        "contractType": "UDC",
        "fromDate": "2022-10-21",
        "toDate": "2030-12-31",
        "basicSalary": 341,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-157",
        "effectiveDate": "2022-10-21",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 341,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-157",
        "bankName": "Canadia Bank",
        "accountNo": "000838298",
        "accountName": "CHEA SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-157",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0965995683.pdf",
        "uploadedAt": "2022-10-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-157",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-10-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-158",
    "empCode": "EMP-00258",
    "badgeNo": "10158",
    "firstName": "Channthea",
    "lastName": "Rath",
    "firstNameEn": "Channthea",
    "lastNameEn": "Rath",
    "nationalId": "0993768296",
    "gender": "FEMALE",
    "dateOfBirth": "1990-09-24",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 594 148",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 187 602",
    "addressLine1": "House #255, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-07-07",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 386,
    "overtimeHourlyRate": 3.62,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-158",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2022-07-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-158",
        "contractType": "FDC",
        "fromDate": "2022-07-07",
        "toDate": "2027-12-31",
        "basicSalary": 386,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-158",
        "effectiveDate": "2022-07-07",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 386,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-158",
        "bankName": "Sathapana Bank",
        "accountNo": "000802825",
        "accountName": "RATH CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-158",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0993768296.pdf",
        "uploadedAt": "2022-07-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-158",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-07-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-159",
    "empCode": "EMP-00259",
    "badgeNo": "10159",
    "firstName": "Sovann",
    "lastName": "Lim",
    "firstNameEn": "Sovann",
    "lastNameEn": "Lim",
    "nationalId": "0967008428",
    "gender": "MALE",
    "dateOfBirth": "1996-02-06",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 959 201",
    "emergencyContactName": "Lim Sambo (Family)",
    "emergencyContactMobile": "+855 89 930 430",
    "addressLine1": "House #144, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-10-06",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 357,
    "overtimeHourlyRate": 3.35,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-159",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2020-10-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-159",
        "contractType": "FDC",
        "fromDate": "2020-10-06",
        "toDate": "2027-12-31",
        "basicSalary": 357,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-159",
        "effectiveDate": "2020-10-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 357,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-159",
        "bankName": "Canadia Bank",
        "accountNo": "000825407",
        "accountName": "LIM SOVANN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-159",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0967008428.pdf",
        "uploadedAt": "2020-10-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-159",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-10-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-160",
    "empCode": "EMP-00260",
    "badgeNo": "10160",
    "firstName": "Monorom",
    "lastName": "Yim",
    "firstNameEn": "Monorom",
    "lastNameEn": "Yim",
    "nationalId": "0913464973",
    "gender": "MALE",
    "dateOfBirth": "2002-01-21",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 853 368",
    "emergencyContactName": "Yim Sambo (Family)",
    "emergencyContactMobile": "+855 89 252 431",
    "addressLine1": "House #139, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-12-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 324,
    "overtimeHourlyRate": 3.04,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-160",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2020-12-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-160",
        "contractType": "UDC",
        "fromDate": "2020-12-06",
        "toDate": "2030-12-31",
        "basicSalary": 324,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-160",
        "effectiveDate": "2020-12-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 324,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-160",
        "bankName": "ABA Bank",
        "accountNo": "000897872",
        "accountName": "YIM MONOROM",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-160",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0913464973.pdf",
        "uploadedAt": "2020-12-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-160",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-12-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-161",
    "empCode": "EMP-00261",
    "badgeNo": "10161",
    "firstName": "Khemara",
    "lastName": "Chan",
    "firstNameEn": "Khemara",
    "lastNameEn": "Chan",
    "nationalId": "0925352167",
    "gender": "MALE",
    "dateOfBirth": "1994-11-04",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 246 311",
    "emergencyContactName": "Chan Chanthy (Family)",
    "emergencyContactMobile": "+855 89 627 324",
    "addressLine1": "House #262, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-10-09",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 318,
    "overtimeHourlyRate": 2.98,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-161",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2020-10-09",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-161",
        "contractType": "FDC",
        "fromDate": "2020-10-09",
        "toDate": "2027-12-31",
        "basicSalary": 318,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-161",
        "effectiveDate": "2020-10-09",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 318,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-161",
        "bankName": "Wing Bank",
        "accountNo": "000414825",
        "accountName": "CHAN KHEMARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-161",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0925352167.pdf",
        "uploadedAt": "2020-10-09",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-161",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-10-09T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-162",
    "empCode": "EMP-00262",
    "badgeNo": "10162",
    "firstName": "Phirun",
    "lastName": "Rath",
    "firstNameEn": "Phirun",
    "lastNameEn": "Rath",
    "nationalId": "0916628239",
    "gender": "MALE",
    "dateOfBirth": "1987-03-06",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 264 332",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 874 295",
    "addressLine1": "House #187, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-03-05",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 393,
    "overtimeHourlyRate": 3.68,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-162",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-03-05",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-162",
        "contractType": "UDC",
        "fromDate": "2026-03-05",
        "toDate": "2030-12-31",
        "basicSalary": 393,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-162",
        "effectiveDate": "2026-03-05",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 393,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-162",
        "bankName": "ABA Bank",
        "accountNo": "000113231",
        "accountName": "RATH PHIRUN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-162",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0916628239.pdf",
        "uploadedAt": "2026-03-05",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-162",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-03-05T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-163",
    "empCode": "EMP-00263",
    "badgeNo": "10163",
    "firstName": "Muny",
    "lastName": "Vann",
    "firstNameEn": "Muny",
    "lastNameEn": "Vann",
    "nationalId": "0953955113",
    "gender": "MALE",
    "dateOfBirth": "1993-08-19",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 924 417",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 544 419",
    "addressLine1": "House #170, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-09-10",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 428,
    "overtimeHourlyRate": 4.01,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-163",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2018-09-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-163",
        "contractType": "UDC",
        "fromDate": "2018-09-10",
        "toDate": "2030-12-31",
        "basicSalary": 428,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-163",
        "effectiveDate": "2018-09-10",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 428,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-163",
        "bankName": "Sathapana Bank",
        "accountNo": "000849130",
        "accountName": "VANN MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-163",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0953955113.pdf",
        "uploadedAt": "2018-09-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-163",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-09-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-164",
    "empCode": "EMP-00264",
    "badgeNo": "10164",
    "firstName": "Vandy",
    "lastName": "Chheng",
    "firstNameEn": "Vandy",
    "lastNameEn": "Chheng",
    "nationalId": "0934032836",
    "gender": "MALE",
    "dateOfBirth": "1985-08-14",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 139 912",
    "emergencyContactName": "Chheng Sambo (Family)",
    "emergencyContactMobile": "+855 89 180 731",
    "addressLine1": "House #157, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-11-08",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 331,
    "overtimeHourlyRate": 3.1,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-164",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2023-11-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-164",
        "contractType": "FDC",
        "fromDate": "2023-11-08",
        "toDate": "2027-12-31",
        "basicSalary": 331,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-164",
        "effectiveDate": "2023-11-08",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 331,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-164",
        "bankName": "ABA Bank",
        "accountNo": "000154471",
        "accountName": "CHHENG VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-164",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0934032836.pdf",
        "uploadedAt": "2023-11-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-164",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-11-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-165",
    "empCode": "EMP-00265",
    "badgeNo": "10165",
    "firstName": "Sinath",
    "lastName": "Rath",
    "firstNameEn": "Sinath",
    "lastNameEn": "Rath",
    "nationalId": "0947263721",
    "gender": "FEMALE",
    "dateOfBirth": "1989-07-17",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 223 873",
    "emergencyContactName": "Rath Sambo (Family)",
    "emergencyContactMobile": "+855 89 153 756",
    "addressLine1": "House #232, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-12-16",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 391,
    "overtimeHourlyRate": 3.67,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-165",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2019-12-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-165",
        "contractType": "UDC",
        "fromDate": "2019-12-16",
        "toDate": "2030-12-31",
        "basicSalary": 391,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-165",
        "effectiveDate": "2019-12-16",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 391,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-165",
        "bankName": "ACLEDA Bank",
        "accountNo": "000276823",
        "accountName": "RATH SINATH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-165",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0947263721.pdf",
        "uploadedAt": "2019-12-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-165",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-12-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-166",
    "empCode": "EMP-00266",
    "badgeNo": "10166",
    "firstName": "Rattana",
    "lastName": "Khuon",
    "firstNameEn": "Rattana",
    "lastNameEn": "Khuon",
    "nationalId": "0939420726",
    "gender": "MALE",
    "dateOfBirth": "1991-02-03",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 399 556",
    "emergencyContactName": "Khuon Chanthy (Family)",
    "emergencyContactMobile": "+855 89 326 110",
    "addressLine1": "House #215, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-05-12",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 436,
    "overtimeHourlyRate": 4.09,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-166",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2019-05-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-166",
        "contractType": "FDC",
        "fromDate": "2019-05-12",
        "toDate": "2027-12-31",
        "basicSalary": 436,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-166",
        "effectiveDate": "2019-05-12",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 436,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-166",
        "bankName": "ABA Bank",
        "accountNo": "000365667",
        "accountName": "KHUON RATTANA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-166",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0939420726.pdf",
        "uploadedAt": "2019-05-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-166",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-05-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-167",
    "empCode": "EMP-00267",
    "badgeNo": "10167",
    "firstName": "Vandy",
    "lastName": "Thach",
    "firstNameEn": "Vandy",
    "lastNameEn": "Thach",
    "nationalId": "0989660715",
    "gender": "MALE",
    "dateOfBirth": "2001-05-09",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 679 863",
    "emergencyContactName": "Thach Vanna (Family)",
    "emergencyContactMobile": "+855 89 417 203",
    "addressLine1": "House #79, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-07-11",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 208,
    "overtimeHourlyRate": 1.95,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-167",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-07-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-167",
        "contractType": "FDC",
        "fromDate": "2022-07-11",
        "toDate": "2027-12-31",
        "basicSalary": 208,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-167",
        "effectiveDate": "2022-07-11",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 208,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-167",
        "bankName": "Canadia Bank",
        "accountNo": "000262980",
        "accountName": "THACH VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-167",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0989660715.pdf",
        "uploadedAt": "2022-07-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-167",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-07-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-168",
    "empCode": "EMP-00268",
    "badgeNo": "10168",
    "firstName": "Narith",
    "lastName": "Rath",
    "firstNameEn": "Narith",
    "lastNameEn": "Rath",
    "nationalId": "0917769676",
    "gender": "MALE",
    "dateOfBirth": "1987-12-16",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 582 914",
    "emergencyContactName": "Rath Sophalla (Family)",
    "emergencyContactMobile": "+855 89 845 836",
    "addressLine1": "House #50, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-04-21",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G4",
    "basicWageMonthly": 378,
    "overtimeHourlyRate": 3.54,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-168",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-04-21",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-168",
        "contractType": "FDC",
        "fromDate": "2026-04-21",
        "toDate": "2027-12-31",
        "basicSalary": 378,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-168",
        "effectiveDate": "2026-04-21",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G4",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 378,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-168",
        "bankName": "ACLEDA Bank",
        "accountNo": "000423693",
        "accountName": "RATH NARITH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-168",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0917769676.pdf",
        "uploadedAt": "2026-04-21",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-168",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-04-21T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-169",
    "empCode": "EMP-00269",
    "badgeNo": "10169",
    "firstName": "Navy",
    "lastName": "Chan",
    "firstNameEn": "Navy",
    "lastNameEn": "Chan",
    "nationalId": "0976867739",
    "gender": "FEMALE",
    "dateOfBirth": "1999-11-26",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 761 608",
    "emergencyContactName": "Chan Sophalla (Family)",
    "emergencyContactMobile": "+855 89 489 886",
    "addressLine1": "House #131, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-22",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 285,
    "overtimeHourlyRate": 2.67,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-169",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-02-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-169",
        "contractType": "UDC",
        "fromDate": "2022-02-22",
        "toDate": "2030-12-31",
        "basicSalary": 285,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-169",
        "effectiveDate": "2022-02-22",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 285,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-169",
        "bankName": "Wing Bank",
        "accountNo": "000375156",
        "accountName": "CHAN NAVY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-169",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0976867739.pdf",
        "uploadedAt": "2022-02-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-169",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-170",
    "empCode": "EMP-00270",
    "badgeNo": "10170",
    "firstName": "Phirun",
    "lastName": "Tep",
    "firstNameEn": "Phirun",
    "lastNameEn": "Tep",
    "nationalId": "0926320291",
    "gender": "MALE",
    "dateOfBirth": "1985-03-24",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 971 300",
    "emergencyContactName": "Tep Chanthy (Family)",
    "emergencyContactMobile": "+855 89 278 692",
    "addressLine1": "House #163, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-10-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 276,
    "overtimeHourlyRate": 2.59,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-170",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2021-10-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-170",
        "contractType": "UDC",
        "fromDate": "2021-10-26",
        "toDate": "2030-12-31",
        "basicSalary": 276,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-170",
        "effectiveDate": "2021-10-26",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 276,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-170",
        "bankName": "Wing Bank",
        "accountNo": "000332842",
        "accountName": "TEP PHIRUN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-170",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0926320291.pdf",
        "uploadedAt": "2021-10-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-170",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-10-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-171",
    "empCode": "EMP-00271",
    "badgeNo": "10171",
    "firstName": "Sovanna",
    "lastName": "Chan",
    "firstNameEn": "Sovanna",
    "lastNameEn": "Chan",
    "nationalId": "0942914969",
    "gender": "FEMALE",
    "dateOfBirth": "1986-05-19",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 497 274",
    "emergencyContactName": "Chan Sophalla (Family)",
    "emergencyContactMobile": "+855 89 101 980",
    "addressLine1": "House #114, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-27",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 253,
    "overtimeHourlyRate": 2.37,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-171",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-02-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-171",
        "contractType": "FDC",
        "fromDate": "2022-02-27",
        "toDate": "2027-12-31",
        "basicSalary": 253,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-171",
        "effectiveDate": "2022-02-27",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 253,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-171",
        "bankName": "ABA Bank",
        "accountNo": "000834354",
        "accountName": "CHAN SOVANNA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-171",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0942914969.pdf",
        "uploadedAt": "2022-02-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-171",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-172",
    "empCode": "EMP-00272",
    "badgeNo": "10172",
    "firstName": "Samnang",
    "lastName": "Ung",
    "firstNameEn": "Samnang",
    "lastNameEn": "Ung",
    "nationalId": "0919774576",
    "gender": "MALE",
    "dateOfBirth": "2001-07-14",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 644 514",
    "emergencyContactName": "Ung Chanthy (Family)",
    "emergencyContactMobile": "+855 89 976 208",
    "addressLine1": "House #172, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-02-11",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 317,
    "overtimeHourlyRate": 2.97,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-172",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2022-02-11",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-172",
        "contractType": "UDC",
        "fromDate": "2022-02-11",
        "toDate": "2030-12-31",
        "basicSalary": 317,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-172",
        "effectiveDate": "2022-02-11",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 317,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-172",
        "bankName": "ACLEDA Bank",
        "accountNo": "000593699",
        "accountName": "UNG SAMNANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-172",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0919774576.pdf",
        "uploadedAt": "2022-02-11",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-172",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-02-11T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-173",
    "empCode": "EMP-00273",
    "badgeNo": "10173",
    "firstName": "Chanthea",
    "lastName": "Sar",
    "firstNameEn": "Chanthea",
    "lastNameEn": "Sar",
    "nationalId": "0923212195",
    "gender": "FEMALE",
    "dateOfBirth": "1989-11-16",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 987 459",
    "emergencyContactName": "Sar Vanna (Family)",
    "emergencyContactMobile": "+855 89 124 630",
    "addressLine1": "House #81, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-07-26",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 261,
    "overtimeHourlyRate": 2.45,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-173",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2022-07-26",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-173",
        "contractType": "UDC",
        "fromDate": "2022-07-26",
        "toDate": "2030-12-31",
        "basicSalary": 261,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-173",
        "effectiveDate": "2022-07-26",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 261,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-173",
        "bankName": "Sathapana Bank",
        "accountNo": "000356854",
        "accountName": "SAR CHANTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-173",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0923212195.pdf",
        "uploadedAt": "2022-07-26",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-173",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-07-26T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-174",
    "empCode": "EMP-00274",
    "badgeNo": "10174",
    "firstName": "Piseth",
    "lastName": "Chheng",
    "firstNameEn": "Piseth",
    "lastNameEn": "Chheng",
    "nationalId": "0952881022",
    "gender": "MALE",
    "dateOfBirth": "2003-05-28",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 278 357",
    "emergencyContactName": "Chheng Chanthy (Family)",
    "emergencyContactMobile": "+855 89 946 544",
    "addressLine1": "House #125, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-10-08",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 385,
    "overtimeHourlyRate": 3.61,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-174",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2026-10-08",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-174",
        "contractType": "UDC",
        "fromDate": "2026-10-08",
        "toDate": "2030-12-31",
        "basicSalary": 385,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-174",
        "effectiveDate": "2026-10-08",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 385,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-174",
        "bankName": "Canadia Bank",
        "accountNo": "000683495",
        "accountName": "CHHENG PISETH",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-174",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0952881022.pdf",
        "uploadedAt": "2026-10-08",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-174",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-10-08T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-175",
    "empCode": "EMP-00275",
    "badgeNo": "10175",
    "firstName": "Sreyneat",
    "lastName": "Long",
    "firstNameEn": "Sreyneat",
    "lastNameEn": "Long",
    "nationalId": "0951054583",
    "gender": "FEMALE",
    "dateOfBirth": "2000-07-21",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 815 506",
    "emergencyContactName": "Long Chanthy (Family)",
    "emergencyContactMobile": "+855 89 795 602",
    "addressLine1": "House #264, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-05-06",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 421,
    "overtimeHourlyRate": 3.95,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-175",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2026-05-06",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-175",
        "contractType": "UDC",
        "fromDate": "2026-05-06",
        "toDate": "2030-12-31",
        "basicSalary": 421,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-175",
        "effectiveDate": "2026-05-06",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Packing Line B",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 421,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-175",
        "bankName": "Sathapana Bank",
        "accountNo": "000195732",
        "accountName": "LONG SREYNEAT",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-175",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0951054583.pdf",
        "uploadedAt": "2026-05-06",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-175",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-05-06T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-176",
    "empCode": "EMP-00276",
    "badgeNo": "10176",
    "firstName": "Kalyan",
    "lastName": "Kim",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Kim",
    "nationalId": "0993615772",
    "gender": "FEMALE",
    "dateOfBirth": "1994-03-12",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 966 300",
    "emergencyContactName": "Kim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 361 427",
    "addressLine1": "House #81, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-05-20",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 321,
    "overtimeHourlyRate": 3.01,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-176",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2024-05-20",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-176",
        "contractType": "FDC",
        "fromDate": "2024-05-20",
        "toDate": "2027-12-31",
        "basicSalary": 321,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-176",
        "effectiveDate": "2024-05-20",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 321,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-176",
        "bankName": "Canadia Bank",
        "accountNo": "000158003",
        "accountName": "KIM KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-176",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0993615772.pdf",
        "uploadedAt": "2024-05-20",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-176",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-05-20T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-177",
    "empCode": "EMP-00277",
    "badgeNo": "10177",
    "firstName": "Chea",
    "lastName": "Ouk",
    "firstNameEn": "Chea",
    "lastNameEn": "Ouk",
    "nationalId": "0940089528",
    "gender": "MALE",
    "dateOfBirth": "1990-06-18",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 416 915",
    "emergencyContactName": "Ouk Chanthy (Family)",
    "emergencyContactMobile": "+855 89 844 665",
    "addressLine1": "House #170, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-09-28",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 332,
    "overtimeHourlyRate": 3.11,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-177",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2021-09-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-177",
        "contractType": "UDC",
        "fromDate": "2021-09-28",
        "toDate": "2030-12-31",
        "basicSalary": 332,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-177",
        "effectiveDate": "2021-09-28",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 332,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-177",
        "bankName": "Sathapana Bank",
        "accountNo": "000708108",
        "accountName": "OUK CHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-177",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0940089528.pdf",
        "uploadedAt": "2021-09-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-177",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-09-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-178",
    "empCode": "EMP-00278",
    "badgeNo": "10178",
    "firstName": "Muny",
    "lastName": "Khuon",
    "firstNameEn": "Muny",
    "lastNameEn": "Khuon",
    "nationalId": "0974426493",
    "gender": "MALE",
    "dateOfBirth": "1992-04-18",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 593 671",
    "emergencyContactName": "Khuon Vanna (Family)",
    "emergencyContactMobile": "+855 89 428 406",
    "addressLine1": "House #257, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-07-14",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 398,
    "overtimeHourlyRate": 3.73,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-178",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2021-07-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-178",
        "contractType": "UDC",
        "fromDate": "2021-07-14",
        "toDate": "2030-12-31",
        "basicSalary": 398,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-178",
        "effectiveDate": "2021-07-14",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 398,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-178",
        "bankName": "ABA Bank",
        "accountNo": "000489574",
        "accountName": "KHUON MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-178",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0974426493.pdf",
        "uploadedAt": "2021-07-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-178",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-07-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-179",
    "empCode": "EMP-00279",
    "badgeNo": "10179",
    "firstName": "Sophal",
    "lastName": "Phon",
    "firstNameEn": "Sophal",
    "lastNameEn": "Phon",
    "nationalId": "0949344612",
    "gender": "MALE",
    "dateOfBirth": "1990-02-27",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 776 212",
    "emergencyContactName": "Phon Sophalla (Family)",
    "emergencyContactMobile": "+855 89 226 913",
    "addressLine1": "House #183, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-04-15",
    "employeeType": "UDC",
    "status": "ACTIVE",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 290,
    "overtimeHourlyRate": 2.72,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-179",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2018-04-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-179",
        "contractType": "UDC",
        "fromDate": "2018-04-15",
        "toDate": "2030-12-31",
        "basicSalary": 290,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-179",
        "effectiveDate": "2018-04-15",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "HR & Compliance",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 290,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-179",
        "bankName": "ACLEDA Bank",
        "accountNo": "000406041",
        "accountName": "PHON SOPHAL",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-179",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0949344612.pdf",
        "uploadedAt": "2018-04-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-179",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-04-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-180",
    "empCode": "EMP-00280",
    "badgeNo": "10180",
    "firstName": "Kanha",
    "lastName": "Pen",
    "firstNameEn": "Kanha",
    "lastNameEn": "Pen",
    "nationalId": "0964813203",
    "gender": "FEMALE",
    "dateOfBirth": "2001-12-07",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 130 528",
    "emergencyContactName": "Pen Sophalla (Family)",
    "emergencyContactMobile": "+855 89 342 836",
    "addressLine1": "House #16, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-11-28",
    "employeeType": "FDC",
    "status": "ACTIVE",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 241,
    "overtimeHourlyRate": 2.26,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-180",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2023-11-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-180",
        "contractType": "FDC",
        "fromDate": "2023-11-28",
        "toDate": "2027-12-31",
        "basicSalary": 241,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-180",
        "effectiveDate": "2023-11-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 241,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-180",
        "bankName": "Canadia Bank",
        "accountNo": "000617036",
        "accountName": "PEN KANHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-180",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0964813203.pdf",
        "uploadedAt": "2023-11-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-180",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-11-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-181",
    "empCode": "EMP-00281",
    "badgeNo": "10181",
    "firstName": "Chantou",
    "lastName": "Sar",
    "firstNameEn": "Chantou",
    "lastNameEn": "Sar",
    "nationalId": "0983371241",
    "gender": "FEMALE",
    "dateOfBirth": "1993-06-07",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 528 977",
    "emergencyContactName": "Sar Chanthy (Family)",
    "emergencyContactMobile": "+855 89 401 721",
    "addressLine1": "House #128, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-02-01",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 302,
    "overtimeHourlyRate": 2.83,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-181",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-02-01",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-181",
        "contractType": "FDC",
        "fromDate": "2026-02-01",
        "toDate": "2027-12-31",
        "basicSalary": 302,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-181",
        "effectiveDate": "2026-02-01",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Packing Line B",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 302,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-181",
        "bankName": "ABA Bank",
        "accountNo": "000610328",
        "accountName": "SAR CHANTOU",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-181",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0983371241.pdf",
        "uploadedAt": "2026-02-01",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-181",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-02-01T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2026-06-30"
  },
  {
    "id": "emp-182",
    "empCode": "EMP-00282",
    "badgeNo": "10182",
    "firstName": "Vannak",
    "lastName": "Ung",
    "firstNameEn": "Vannak",
    "lastNameEn": "Ung",
    "nationalId": "0913657923",
    "gender": "MALE",
    "dateOfBirth": "1991-01-18",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 771 748",
    "emergencyContactName": "Ung Chanthy (Family)",
    "emergencyContactMobile": "+855 89 380 857",
    "addressLine1": "House #56, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-08-13",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-cutting",
    "deptName": "Cutting Dept",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 329,
    "overtimeHourlyRate": 3.08,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-182",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2023-08-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-182",
        "contractType": "FDC",
        "fromDate": "2023-08-13",
        "toDate": "2027-12-31",
        "basicSalary": 329,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-182",
        "effectiveDate": "2023-08-13",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Cutting Dept",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 329,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-182",
        "bankName": "ABA Bank",
        "accountNo": "000256687",
        "accountName": "UNG VANNAK",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-182",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0913657923.pdf",
        "uploadedAt": "2023-08-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-182",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-08-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2023-06-30"
  },
  {
    "id": "emp-183",
    "empCode": "EMP-00283",
    "badgeNo": "10183",
    "firstName": "Sovann",
    "lastName": "Sin",
    "firstNameEn": "Sovann",
    "lastNameEn": "Sin",
    "nationalId": "0938899211",
    "gender": "MALE",
    "dateOfBirth": "1994-01-21",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 616 801",
    "emergencyContactName": "Sin Chanthy (Family)",
    "emergencyContactMobile": "+855 89 476 467",
    "addressLine1": "House #159, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-09-07",
    "employeeType": "UDC",
    "status": "PROBATION",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 347,
    "overtimeHourlyRate": 3.25,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-183",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2025-09-07",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-183",
        "contractType": "UDC",
        "fromDate": "2025-09-07",
        "toDate": "2030-12-31",
        "basicSalary": 347,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-183",
        "effectiveDate": "2025-09-07",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 347,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-183",
        "bankName": "ACLEDA Bank",
        "accountNo": "000493139",
        "accountName": "SIN SOVANN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-183",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0938899211.pdf",
        "uploadedAt": "2025-09-07",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-183",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-09-07T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2025-06-30"
  },
  {
    "id": "emp-184",
    "empCode": "EMP-00284",
    "badgeNo": "10184",
    "firstName": "Channthea",
    "lastName": "Poeu",
    "firstNameEn": "Channthea",
    "lastNameEn": "Poeu",
    "nationalId": "0937590623",
    "gender": "FEMALE",
    "dateOfBirth": "2000-05-01",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 692 598",
    "emergencyContactName": "Poeu Sambo (Family)",
    "emergencyContactMobile": "+855 89 171 427",
    "addressLine1": "House #24, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2018-03-10",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G1",
    "basicWageMonthly": 253,
    "overtimeHourlyRate": 2.37,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-184",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2018-03-10",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-184",
        "contractType": "FDC",
        "fromDate": "2018-03-10",
        "toDate": "2027-12-31",
        "basicSalary": 253,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-184",
        "effectiveDate": "2018-03-10",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Packing Line B",
        "grade": "G1",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 253,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-184",
        "bankName": "Wing Bank",
        "accountNo": "000431115",
        "accountName": "POEU CHANNTHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-184",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0937590623.pdf",
        "uploadedAt": "2018-03-10",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-184",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2018-03-10T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2018-06-30"
  },
  {
    "id": "emp-185",
    "empCode": "EMP-00285",
    "badgeNo": "10185",
    "firstName": "Sokha",
    "lastName": "Vong",
    "firstNameEn": "Sokha",
    "lastNameEn": "Vong",
    "nationalId": "0976983547",
    "gender": "FEMALE",
    "dateOfBirth": "2005-02-10",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 778 777",
    "emergencyContactName": "Vong Sophalla (Family)",
    "emergencyContactMobile": "+855 89 729 908",
    "addressLine1": "House #144, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-12-15",
    "employeeType": "UDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 314,
    "overtimeHourlyRate": 2.94,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-185",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-12-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-185",
        "contractType": "UDC",
        "fromDate": "2019-12-15",
        "toDate": "2030-12-31",
        "basicSalary": 314,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-185",
        "effectiveDate": "2019-12-15",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 314,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-185",
        "bankName": "Canadia Bank",
        "accountNo": "000536818",
        "accountName": "VONG SOKHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-185",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0976983547.pdf",
        "uploadedAt": "2019-12-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-185",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-12-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2019-06-30"
  },
  {
    "id": "emp-186",
    "empCode": "EMP-00286",
    "badgeNo": "10186",
    "firstName": "Muny",
    "lastName": "Sam",
    "firstNameEn": "Muny",
    "lastNameEn": "Sam",
    "nationalId": "0972069689",
    "gender": "MALE",
    "dateOfBirth": "1986-12-18",
    "bloodType": "AB+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 890 260",
    "emergencyContactName": "Sam Sophalla (Family)",
    "emergencyContactMobile": "+855 89 440 411",
    "addressLine1": "House #138, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2021-10-25",
    "employeeType": "UDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-maintenance",
    "deptName": "Machine Maintenance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 354,
    "overtimeHourlyRate": 3.32,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-186",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2021-10-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-186",
        "contractType": "UDC",
        "fromDate": "2021-10-25",
        "toDate": "2030-12-31",
        "basicSalary": 354,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-186",
        "effectiveDate": "2021-10-25",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Machine Maintenance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 354,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-186",
        "bankName": "Sathapana Bank",
        "accountNo": "000238862",
        "accountName": "SAM MUNY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-186",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0972069689.pdf",
        "uploadedAt": "2021-10-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-186",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2021-10-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2021-06-30"
  },
  {
    "id": "emp-187",
    "empCode": "EMP-00287",
    "badgeNo": "10187",
    "firstName": "Serey",
    "lastName": "Vann",
    "firstNameEn": "Serey",
    "lastNameEn": "Vann",
    "nationalId": "0997070269",
    "gender": "MALE",
    "dateOfBirth": "1988-06-12",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 173 685",
    "emergencyContactName": "Vann Sophalla (Family)",
    "emergencyContactMobile": "+855 89 811 376",
    "addressLine1": "House #253, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-07-02",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-5",
    "lineName": "Packing Line B",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 301,
    "overtimeHourlyRate": 2.82,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-187",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2025-07-02",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-187",
        "contractType": "FDC",
        "fromDate": "2025-07-02",
        "toDate": "2027-12-31",
        "basicSalary": 301,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-187",
        "effectiveDate": "2025-07-02",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Packing Line B",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 301,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-187",
        "bankName": "ACLEDA Bank",
        "accountNo": "000594753",
        "accountName": "VANN SEREY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-187",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0997070269.pdf",
        "uploadedAt": "2025-07-02",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-187",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-07-02T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2025-06-30"
  },
  {
    "id": "emp-188",
    "empCode": "EMP-00288",
    "badgeNo": "10188",
    "firstName": "Kalyan",
    "lastName": "Sin",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Sin",
    "nationalId": "0956572593",
    "gender": "FEMALE",
    "dateOfBirth": "2003-04-05",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 569 346",
    "emergencyContactName": "Sin Chanthy (Family)",
    "emergencyContactMobile": "+855 89 963 823",
    "addressLine1": "House #200, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-12-14",
    "employeeType": "UDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 299,
    "overtimeHourlyRate": 2.8,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-188",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2020-12-14",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-188",
        "contractType": "UDC",
        "fromDate": "2020-12-14",
        "toDate": "2030-12-31",
        "basicSalary": 299,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-188",
        "effectiveDate": "2020-12-14",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 299,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-188",
        "bankName": "ACLEDA Bank",
        "accountNo": "000338067",
        "accountName": "SIN KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-188",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0956572593.pdf",
        "uploadedAt": "2020-12-14",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-188",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-12-14T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2020-06-30"
  },
  {
    "id": "emp-189",
    "empCode": "EMP-00289",
    "badgeNo": "10189",
    "firstName": "Samnang",
    "lastName": "Sam",
    "firstNameEn": "Samnang",
    "lastNameEn": "Sam",
    "nationalId": "0926620099",
    "gender": "MALE",
    "dateOfBirth": "1989-12-26",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 491 451",
    "emergencyContactName": "Sam Sophalla (Family)",
    "emergencyContactMobile": "+855 89 986 478",
    "addressLine1": "House #200, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-06-22",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-finishing",
    "deptName": "Finishing & Labeling",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 289,
    "overtimeHourlyRate": 2.71,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-189",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2023-06-22",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-189",
        "contractType": "FDC",
        "fromDate": "2023-06-22",
        "toDate": "2027-12-31",
        "basicSalary": 289,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-189",
        "effectiveDate": "2023-06-22",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Finishing & Labeling",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 289,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-189",
        "bankName": "ACLEDA Bank",
        "accountNo": "000580177",
        "accountName": "SAM SAMNANG",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-189",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0926620099.pdf",
        "uploadedAt": "2023-06-22",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-189",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-06-22T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2023-06-30"
  },
  {
    "id": "emp-190",
    "empCode": "EMP-00290",
    "badgeNo": "10190",
    "firstName": "Sreyneat",
    "lastName": "Thach",
    "firstNameEn": "Sreyneat",
    "lastNameEn": "Thach",
    "nationalId": "0931833886",
    "gender": "FEMALE",
    "dateOfBirth": "1996-07-23",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 296 924",
    "emergencyContactName": "Thach Chanthy (Family)",
    "emergencyContactMobile": "+855 89 998 427",
    "addressLine1": "House #65, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2025-03-03",
    "employeeType": "UDC",
    "status": "PROBATION",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-warehouse",
    "deptName": "Raw Materials Warehouse",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 216,
    "overtimeHourlyRate": 2.03,
    "currency": "USD",
    "supervisorName": "Sokha Chan (QC Supervisor)",
    "certifications": [
      {
        "id": "c-190",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2025-03-03",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-190",
        "contractType": "UDC",
        "fromDate": "2025-03-03",
        "toDate": "2030-12-31",
        "basicSalary": 216,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-190",
        "effectiveDate": "2025-03-03",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Raw Materials Warehouse",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 216,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-190",
        "bankName": "ABA Bank",
        "accountNo": "000604878",
        "accountName": "THACH SREYNEAT",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-190",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0931833886.pdf",
        "uploadedAt": "2025-03-03",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-190",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2025-03-03T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2025-06-30"
  },
  {
    "id": "emp-191",
    "empCode": "EMP-00291",
    "badgeNo": "10191",
    "firstName": "Makara",
    "lastName": "Tep",
    "firstNameEn": "Makara",
    "lastNameEn": "Tep",
    "nationalId": "0969899138",
    "gender": "MALE",
    "dateOfBirth": "1994-06-23",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 191 842",
    "emergencyContactName": "Tep Vanna (Family)",
    "emergencyContactMobile": "+855 89 681 186",
    "addressLine1": "House #44, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2024-06-27",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 290,
    "overtimeHourlyRate": 2.72,
    "currency": "USD",
    "supervisorName": "Rattana Kim (Maintenance Supervisor)",
    "certifications": [
      {
        "id": "c-191",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2024-06-27",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-191",
        "contractType": "FDC",
        "fromDate": "2024-06-27",
        "toDate": "2027-12-31",
        "basicSalary": 290,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-191",
        "effectiveDate": "2024-06-27",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 290,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-191",
        "bankName": "ACLEDA Bank",
        "accountNo": "000288171",
        "accountName": "TEP MAKARA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-191",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0969899138.pdf",
        "uploadedAt": "2024-06-27",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-191",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2024-06-27T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2024-06-30"
  },
  {
    "id": "emp-192",
    "empCode": "EMP-00292",
    "badgeNo": "10192",
    "firstName": "Kalyan",
    "lastName": "Ouk",
    "firstNameEn": "Kalyan",
    "lastNameEn": "Ouk",
    "nationalId": "0989040774",
    "gender": "FEMALE",
    "dateOfBirth": "1991-02-21",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 217 148",
    "emergencyContactName": "Ouk Vanna (Family)",
    "emergencyContactMobile": "+855 89 495 539",
    "addressLine1": "House #106, Sangkat Choam Chao 3, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2023-04-04",
    "employeeType": "FDC",
    "status": "PROBATION",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G4",
    "basicWageMonthly": 349,
    "overtimeHourlyRate": 3.27,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-192",
        "name": "Garment Skill Certification G4",
        "code": "CERT-G4",
        "issuedDate": "2023-04-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-192",
        "contractType": "FDC",
        "fromDate": "2023-04-04",
        "toDate": "2027-12-31",
        "basicSalary": 349,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-192",
        "effectiveDate": "2023-04-04",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G4",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 349,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-192",
        "bankName": "Sathapana Bank",
        "accountNo": "000308672",
        "accountName": "OUK KALYAN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-192",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0989040774.pdf",
        "uploadedAt": "2023-04-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-192",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2023-04-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ],
    "probationEndDate": "2023-06-30"
  },
  {
    "id": "emp-193",
    "empCode": "EMP-00293",
    "badgeNo": "10193",
    "firstName": "Narin",
    "lastName": "Chhum",
    "firstNameEn": "Narin",
    "lastNameEn": "Chhum",
    "nationalId": "0947951377",
    "gender": "FEMALE",
    "dateOfBirth": "1995-06-03",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 98 975 561",
    "emergencyContactName": "Chhum Sambo (Family)",
    "emergencyContactMobile": "+855 89 116 582",
    "addressLine1": "House #140, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-11-15",
    "employeeType": "UDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-1",
    "lineName": "Sewing Line 1 (Juki)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G2",
    "basicWageMonthly": 268,
    "overtimeHourlyRate": 2.51,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-193",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2020-11-15",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-193",
        "contractType": "UDC",
        "fromDate": "2020-11-15",
        "toDate": "2030-12-31",
        "basicSalary": 268,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-193",
        "effectiveDate": "2020-11-15",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 1 (Juki)",
        "grade": "G2",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 268,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-193",
        "bankName": "Wing Bank",
        "accountNo": "000566236",
        "accountName": "CHHUM NARIN",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-193",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0947951377.pdf",
        "uploadedAt": "2020-11-15",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-193",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-11-15T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-194",
    "empCode": "EMP-00294",
    "badgeNo": "10194",
    "firstName": "Sophea",
    "lastName": "Phon",
    "firstNameEn": "Sophea",
    "lastNameEn": "Phon",
    "nationalId": "0973746363",
    "gender": "FEMALE",
    "dateOfBirth": "1990-09-05",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 70 119 178",
    "emergencyContactName": "Phon Chanthy (Family)",
    "emergencyContactMobile": "+855 89 377 112",
    "addressLine1": "House #156, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-06-28",
    "employeeType": "UDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 268,
    "overtimeHourlyRate": 2.51,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-194",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-06-28",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-194",
        "contractType": "UDC",
        "fromDate": "2026-06-28",
        "toDate": "2030-12-31",
        "basicSalary": 268,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-194",
        "effectiveDate": "2026-06-28",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 268,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-194",
        "bankName": "Canadia Bank",
        "accountNo": "000613264",
        "accountName": "PHON SOPHEA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-194",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0973746363.pdf",
        "uploadedAt": "2026-06-28",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-194",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-06-28T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-195",
    "empCode": "EMP-00295",
    "badgeNo": "10195",
    "firstName": "Chenda",
    "lastName": "Rath",
    "firstNameEn": "Chenda",
    "lastNameEn": "Rath",
    "nationalId": "0968050624",
    "gender": "FEMALE",
    "dateOfBirth": "2001-09-12",
    "bloodType": "B+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 12 645 146",
    "emergencyContactName": "Rath Vanna (Family)",
    "emergencyContactMobile": "+855 89 302 417",
    "addressLine1": "House #246, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-12-16",
    "employeeType": "UDC",
    "status": "SUSPENDED",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G5",
    "basicWageMonthly": 389,
    "overtimeHourlyRate": 3.65,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-195",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2022-12-16",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-195",
        "contractType": "UDC",
        "fromDate": "2022-12-16",
        "toDate": "2030-12-31",
        "basicSalary": 389,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-195",
        "effectiveDate": "2022-12-16",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G5",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 389,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-195",
        "bankName": "ACLEDA Bank",
        "accountNo": "000891531",
        "accountName": "RATH CHENDA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-195",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0968050624.pdf",
        "uploadedAt": "2022-12-16",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-195",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-12-16T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-196",
    "empCode": "EMP-00296",
    "badgeNo": "10196",
    "firstName": "Kanha",
    "lastName": "Kim",
    "firstNameEn": "Kanha",
    "lastNameEn": "Kim",
    "nationalId": "0958492184",
    "gender": "FEMALE",
    "dateOfBirth": "1998-11-20",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 307 864",
    "emergencyContactName": "Kim Sophalla (Family)",
    "emergencyContactMobile": "+855 89 842 511",
    "addressLine1": "House #251, Sangkat Choam Chao 2, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2019-06-04",
    "employeeType": "UDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-hr",
    "deptName": "HR & Compliance",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G3",
    "basicWageMonthly": 326,
    "overtimeHourlyRate": 3.06,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-196",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2019-06-04",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-196",
        "contractType": "UDC",
        "fromDate": "2019-06-04",
        "toDate": "2030-12-31",
        "basicSalary": 326,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-196",
        "effectiveDate": "2019-06-04",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "HR & Compliance",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G3",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 326,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-196",
        "bankName": "ABA Bank",
        "accountNo": "000446005",
        "accountName": "KIM KANHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-196",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0958492184.pdf",
        "uploadedAt": "2019-06-04",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-196",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2019-06-04T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-197",
    "empCode": "EMP-00297",
    "badgeNo": "10197",
    "firstName": "Vandy",
    "lastName": "Ros",
    "firstNameEn": "Vandy",
    "lastNameEn": "Ros",
    "nationalId": "0914389189",
    "gender": "MALE",
    "dateOfBirth": "2002-07-16",
    "bloodType": "O+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 691 992",
    "emergencyContactName": "Ros Sophalla (Family)",
    "emergencyContactMobile": "+855 89 255 358",
    "addressLine1": "House #207, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2020-09-05",
    "employeeType": "FDC",
    "status": "SUSPENDED",
    "plantId": "plant-2",
    "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
    "deptId": "dept-sewing",
    "deptName": "Sewing & Assembly",
    "lineId": "line-3",
    "lineName": "Sewing Line 3 (Pegasus)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G5",
    "basicWageMonthly": 392,
    "overtimeHourlyRate": 3.68,
    "currency": "USD",
    "supervisorName": "Bopha Vong (Packing Lead)",
    "certifications": [
      {
        "id": "c-197",
        "name": "Garment Skill Certification G5",
        "code": "CERT-G5",
        "issuedDate": "2020-09-05",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-197",
        "contractType": "FDC",
        "fromDate": "2020-09-05",
        "toDate": "2027-12-31",
        "basicSalary": 392,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-197",
        "effectiveDate": "2020-09-05",
        "plantName": "Plant 2 \u2014 PPSEZ Finishing & Packaging",
        "deptName": "Sewing & Assembly",
        "lineName": "Sewing Line 3 (Pegasus)",
        "grade": "G5",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 392,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-197",
        "bankName": "ACLEDA Bank",
        "accountNo": "000577312",
        "accountName": "ROS VANDY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-197",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0914389189.pdf",
        "uploadedAt": "2020-09-05",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-197",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2020-09-05T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-198",
    "empCode": "EMP-00298",
    "badgeNo": "10198",
    "firstName": "Phalla",
    "lastName": "Hok",
    "firstNameEn": "Phalla",
    "lastNameEn": "Hok",
    "nationalId": "0973602028",
    "gender": "FEMALE",
    "dateOfBirth": "1992-08-23",
    "bloodType": "O-",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 239 928",
    "emergencyContactName": "Hok Sophalla (Family)",
    "emergencyContactMobile": "+855 89 849 379",
    "addressLine1": "House #62, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-11-25",
    "employeeType": "FDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift B (16:00 - 00:30)",
    "grade": "G2",
    "basicWageMonthly": 283,
    "overtimeHourlyRate": 2.65,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-198",
        "name": "Garment Skill Certification G2",
        "code": "CERT-G2",
        "issuedDate": "2026-11-25",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-198",
        "contractType": "FDC",
        "fromDate": "2026-11-25",
        "toDate": "2027-12-31",
        "basicSalary": 283,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-198",
        "effectiveDate": "2026-11-25",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G2",
        "shiftGroup": "Shift B (16:00 - 00:30)",
        "basicWageMonthly": 283,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-198",
        "bankName": "Canadia Bank",
        "accountNo": "000304579",
        "accountName": "HOK PHALLA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-198",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0973602028.pdf",
        "uploadedAt": "2026-11-25",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-198",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-11-25T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-199",
    "empCode": "EMP-00299",
    "badgeNo": "10199",
    "firstName": "Kanha",
    "lastName": "Vann",
    "firstNameEn": "Kanha",
    "lastNameEn": "Vann",
    "nationalId": "0922128120",
    "gender": "FEMALE",
    "dateOfBirth": "2000-11-02",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 97 999 142",
    "emergencyContactName": "Vann Vanna (Family)",
    "emergencyContactMobile": "+855 89 546 862",
    "addressLine1": "House #194, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2022-04-12",
    "employeeType": "UDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-ironing",
    "deptName": "Ironing & Packing",
    "lineId": "line-4",
    "lineName": "Cutting Line A (Gerber)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G1",
    "basicWageMonthly": 242,
    "overtimeHourlyRate": 2.27,
    "currency": "USD",
    "supervisorName": "Chhay Meas (Line 1 Leader)",
    "certifications": [
      {
        "id": "c-199",
        "name": "Garment Skill Certification G1",
        "code": "CERT-G1",
        "issuedDate": "2022-04-12",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-199",
        "contractType": "UDC",
        "fromDate": "2022-04-12",
        "toDate": "2030-12-31",
        "basicSalary": 242,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-199",
        "effectiveDate": "2022-04-12",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Ironing & Packing",
        "lineName": "Cutting Line A (Gerber)",
        "grade": "G1",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 242,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-199",
        "bankName": "ABA Bank",
        "accountNo": "000812945",
        "accountName": "VANN KANHA",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-199",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0922128120.pdf",
        "uploadedAt": "2022-04-12",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-199",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2022-04-12T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  },
  {
    "id": "emp-200",
    "empCode": "EMP-00300",
    "badgeNo": "10200",
    "firstName": "Chhay",
    "lastName": "Hok",
    "firstNameEn": "Chhay",
    "lastNameEn": "Hok",
    "nationalId": "0985275571",
    "gender": "MALE",
    "dateOfBirth": "1989-09-01",
    "bloodType": "A+",
    "nationality": "Cambodian",
    "mobilePrimary": "+855 89 209 886",
    "emergencyContactName": "Hok Vanna (Family)",
    "emergencyContactMobile": "+855 89 509 699",
    "addressLine1": "House #151, Sangkat Choam Chao 1, Khan Pur Senchey, Phnom Penh",
    "photoUrl": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256",
    "joinDate": "2026-09-13",
    "employeeType": "FDC",
    "status": "SUSPENDED",
    "plantId": "plant-1",
    "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
    "deptId": "dept-qc",
    "deptName": "Quality Control (QA/QC)",
    "lineId": "line-2",
    "lineName": "Sewing Line 2 (Brother)",
    "shiftGroup": "Shift A (07:00 - 16:00)",
    "grade": "G3",
    "basicWageMonthly": 307,
    "overtimeHourlyRate": 2.88,
    "currency": "USD",
    "supervisorName": "Sophal Heng (Cutting Line Lead)",
    "certifications": [
      {
        "id": "c-200",
        "name": "Garment Skill Certification G3",
        "code": "CERT-G3",
        "issuedDate": "2026-09-13",
        "expiryDate": "2030-12-31",
        "status": "VALID"
      }
    ],
    "contracts": [
      {
        "id": "cnt-200",
        "contractType": "FDC",
        "fromDate": "2026-09-13",
        "toDate": "2027-12-31",
        "basicSalary": 307,
        "status": "ACTIVE"
      }
    ],
    "positionHistory": [
      {
        "id": "pos-200",
        "effectiveDate": "2026-09-13",
        "plantName": "Plant 1 \u2014 PPSEZ Heavy Garment Assembly",
        "deptName": "Quality Control (QA/QC)",
        "lineName": "Sewing Line 2 (Brother)",
        "grade": "G3",
        "shiftGroup": "Shift A (07:00 - 16:00)",
        "basicWageMonthly": 307,
        "currency": "USD",
        "changeReason": "Initial Hiring"
      }
    ],
    "bankAccounts": [
      {
        "id": "bank-200",
        "bankName": "Canadia Bank",
        "accountNo": "000596923",
        "accountName": "HOK CHHAY",
        "splitPct": 100,
        "isPrimary": true,
        "isOnHold": false
      }
    ],
    "documents": [
      {
        "id": "doc-200",
        "category": "NATIONAL_ID",
        "fileName": "Cambodia_ID_0985275571.pdf",
        "uploadedAt": "2026-09-13",
        "status": "UPLOADED",
        "fileHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      }
    ],
    "disciplinaryRecords": [],
    "auditLogs": [
      {
        "id": "aud-200",
        "action": "CREATE",
        "changedBy": "HR Admin",
        "timestamp": "2026-09-13T08:00:00Z",
        "ipAddress": "192.168.1.100"
      }
    ]
  }
];
