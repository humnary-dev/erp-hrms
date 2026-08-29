import { TemplateType } from "@/lib/api/types";

export const EXCEL_TEMPLATE_TYPES: TemplateType[] = [
  "EMPLOYEE_LIST",
  "POSITION_COMPENSATION_EXPORT",
  "TRANSFER_EXPORT",
  "TERMINATION_EXPORT",
  "DISCIPLINARY_BOARD_EXPORT",
  "EMPLOYEE_UNION_EXPORT",
  "EMPLOYEE_DOCUMENT_EXPORT",
  "EMPLOYEE_CONTRACT_EXPORT",
];

export const HTML_TEMPLATE_TYPES: TemplateType[] = [
  "POSITION_COMPENSATION_REPORT",
  "TRANSFER_REPORT",
  "TERMINATION_REPORT",
  "DISCIPLINARY_BOARD_REPORT",
  "EMPLOYEE_UNION_REPORT",
  "EMPLOYEE_DOCUMENT_REPORT",
  "EMPLOYEE_CONTRACT_REPORT",
  "TRAINING_REPORT",
];

export function isExcelTemplateType(type: TemplateType): boolean {
  return EXCEL_TEMPLATE_TYPES.includes(type);
}

export function isHtmlTemplateType(type: TemplateType): boolean {
  return HTML_TEMPLATE_TYPES.includes(type);
}

export function isNonPdfPreviewTemplateType(type: TemplateType): boolean {
  return isExcelTemplateType(type) || isHtmlTemplateType(type);
}

export function allowedTemplateExtensions(type: TemplateType): string[] {
  if (isExcelTemplateType(type)) {
    return [".xlsx", ".xls", ".csv"];
  }
  if (isHtmlTemplateType(type)) {
    return [".html", ".htm"];
  }
  return [".doc", ".docx", ".odt"];
}

export function templateFileAccept(type: TemplateType): string {
  return allowedTemplateExtensions(type).join(",");
}

export function templateUploadHint(type: TemplateType): string {
  if (isExcelTemplateType(type)) {
    return "Add an .xlsx, .xls, or .csv template with a header row";
  }
  if (isHtmlTemplateType(type)) {
    return "Add an .html template with Go template syntax for repeating rows";
  }
  return "Add .doc, .docx, or .odt template with variable placeholders";
}

export function templateFileLabel(type: TemplateType): string {
  if (isExcelTemplateType(type)) {
    return "Template File (.xlsx, .xls, .csv up to 15MB) *";
  }
  if (isHtmlTemplateType(type)) {
    return "Template File (.html up to 15MB) *";
  }
  return "Template File (.odt, .doc, .docx up to 15MB) *";
}

export function invalidTemplateFormatMessage(type: TemplateType, ext: string): string {
  if (isExcelTemplateType(type)) {
    return `Invalid file format (${ext}). Only .xlsx, .xls, and .csv files are supported for Excel export templates.`;
  }
  if (isHtmlTemplateType(type)) {
    return `Invalid file format (${ext}). Only .html files are supported for board report templates.`;
  }
  return `Invalid file format (${ext}). Only .doc, .docx, and .odt documents are supported.`;
}

export function missingTemplateFileMessage(type: TemplateType): string {
  if (isExcelTemplateType(type)) {
    return "Please select a valid .xlsx, .xls, or .csv template file.";
  }
  if (isHtmlTemplateType(type)) {
    return "Please select a valid .html template file.";
  }
  return "Please select a valid .doc, .docx, or .odt template file.";
}
