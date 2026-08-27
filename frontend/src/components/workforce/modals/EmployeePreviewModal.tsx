"use client";

import React from "react";
import Modal from "@/components/ui/Modal";
import { Employee } from "@/types/workforce";
import EmployeePhotoAvatar from "../EmployeePhotoAvatar";
import { Mail, Phone, MapPin, Briefcase } from "lucide-react";

interface EmployeePreviewModalProps {
  employee: Employee | null | undefined;
  isOpen: boolean;
  onClose: () => void;
}

export default function EmployeePreviewModal({ employee, isOpen, onClose }: EmployeePreviewModalProps) {
  if (!employee) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Employee Quick View" size="compact">
      <div className="space-y-6 p-1">
        <div className="flex flex-col items-center text-center space-y-3">
          <EmployeePhotoAvatar employee={employee} canEdit={false} size="lg" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {employee.firstName} {employee.lastName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-mono">
              {employee.empCode}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 w-fit">
            {employee.status}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Position</span>
                <span className="text-slate-700 dark:text-slate-300">{employee.position?.name || "N/A"}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Organization</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {employee.plantName} &gt; {employee.deptName} &gt; {employee.lineName}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Mobile</span>
                <span className="text-slate-700 dark:text-slate-300">{employee.mobilePrimary || "N/A"}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Email</span>
                <span className="text-slate-700 dark:text-slate-300">Not Provided</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
