"use client";

import React, { useRef, useState } from "react";
import { Camera, Loader2, User } from "lucide-react";
import { Employee } from "@/types/workforce";
import { useEmployeePhotoUrlQuery, useUploadEmployeePhotoMutation } from "@/hooks/useEmployeePhoto";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface EmployeePhotoAvatarProps {
  employee: Employee;
  canEdit: boolean;
  size?: "sm" | "md" | "lg";
  shape?: "circle" | "rectangle";
}

/**
 * photo_url on the employee record is a raw storage object key (see types/workforce.ts's doc
 * comment on Employee.photoUrl), not a directly-renderable URL — the actual <img src> comes from
 * useEmployeePhotoUrlQuery's auto-refreshing presigned URL. hasPhoto gates that query so an
 * employee with no photo never fires a request the backend would 404 anyway.
 */
export default function EmployeePhotoAvatar({
  employee,
  canEdit,
  size = "lg",
  shape = "rectangle",
}: EmployeePhotoAvatarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const hasPhoto = !!employee.photoUrl;
  const photoQuery = useEmployeePhotoUrlQuery(employee.id, hasPhoto);
  const uploadMutation = useUploadEmployeePhotoMutation();

  const shapeClass = shape === "rectangle" ? "rounded-lg" : "rounded-full";

  const dims =
    shape === "rectangle"
      ? size === "lg"
        ? "w-20 h-24 text-2xl"
        : size === "md"
        ? "w-14 h-16 text-lg"
        : "w-10 h-12 text-sm"
      : size === "lg"
      ? "w-16 h-16 text-xl"
      : size === "md"
      ? "w-12 h-12 text-sm"
      : "w-9 h-9 text-xs";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Photo must be an image file.");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setError("Photo must be under 5MB.");
      return;
    }

    uploadMutation.mutate(
      { employeeId: employee.id, file },
      { onError: (err) => setError(err.message || "Upload failed.") }
    );
  };

  const isBusy = uploadMutation.isPending || (hasPhoto && photoQuery.isLoading);

  return (
    <div className="flex flex-col items-start gap-1">
      <div
        className={`relative ${dims} ${shapeClass} bg-slate-200 dark:bg-slate-800 border-2 border-blue-500/40 overflow-hidden flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 shadow-xs group ${
          canEdit ? "cursor-pointer" : ""
        }`}
        onClick={() => canEdit && fileInputRef.current?.click()}
        onDoubleClick={() => canEdit && fileInputRef.current?.click()}
        title={canEdit ? "Click or double-click to upload a new photo" : undefined}
      >
        {photoQuery.data?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- presigned S3 URL, not an app asset next/image can optimize
          <img src={photoQuery.data.url} alt="Employee photo" className="w-full h-full object-cover" />
        ) : isBusy ? (
          <Loader2 className="w-1/3 h-1/3 animate-spin text-slate-400" />
        ) : employee.firstName ? (
          employee.firstName[0]
        ) : (
          <User className="w-1/2 h-1/2" />
        )}

        {canEdit && (
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-0.5 text-white">
            <Camera className="w-5 h-5" />
            <span className="text-[9px] font-medium leading-none">Upload</span>
          </div>
        )}
      </div>

      {canEdit && (
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      )}
      {error && <p className="text-[10px] text-rose-400 max-w-[8rem]">{error}</p>}
    </div>
  );
}
