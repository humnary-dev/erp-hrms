"use client";

import React, { useRef } from "react";

function yearSegmentTooLong(value: string): boolean {
  if (!value) return false;
  const year = value.split("-")[0];
  return year.length > 4;
}

export interface DateInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "value"> {
  value?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function DateInput({
  value,
  onChange,
  onInput,
  className,
  ...props
}: DateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const revertToValue = () => {
    if (inputRef.current) {
      inputRef.current.value = value ?? "";
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (yearSegmentTooLong(e.target.value)) {
      revertToValue();
      return;
    }
    onChange(e);
  };

  const handleInput = (e: React.InputEvent<HTMLInputElement>) => {
    const target = e.target as HTMLInputElement;
    if (yearSegmentTooLong(target.value)) {
      revertToValue();
      return;
    }
    onInput?.(e);
  };

  return (
    <input
      ref={inputRef}
      type="date"
      value={value ?? ""}
      onChange={handleChange}
      onInput={handleInput}
      className={className}
      {...props}
    />
  );
}
