"use client";

import React from "react";
import { Employee } from "@/types/workforce";
import { GraduationCap, Award, Calendar, BookOpen, AlertCircle } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function EducationLicenseTab({ employee }: { employee: Employee }) {
  return (
    <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300">
      {/* Education Details */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-blue-500" />
          Education & Academic Background
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-start gap-2.5">
            <BookOpen className="w-4 h-4 text-slate-400 mt-0.5" />
            <div>
              <p className="text-[10px] text-slate-500">Name of School / Institution</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{employee.educationSchoolName || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <GraduationCap className="w-4 h-4 text-slate-400 mt-0.5" />
            <div>
              <p className="text-[10px] text-slate-500">Degree / Qualification</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{employee.educationDegree || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Award className="w-4 h-4 text-slate-400 mt-0.5" />
            <div>
              <p className="text-[10px] text-slate-500">Field of Study / Major</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">{employee.educationFieldOfStudy || "—"}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-slate-400 mt-0.5" />
            <div>
              <p className="text-[10px] text-slate-500">Graduation Date</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                {employee.educationGraduationDate ? formatDate(employee.educationGraduationDate) : "—"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Professional License Placeholder */}
      <div>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          Professional Licenses & Certifications
        </h3>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 text-amber-600 dark:text-amber-400 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-xs font-medium">
            License tracking — field list TBD (pending backend license schema definition).
          </p>
        </div>
      </div>
    </div>
  );
}
