"use client";

import React, { useRef } from "react";

function yearSegmentTooLong(value: string): boolean {
  if (!value) return false;
  const year = value.split("-")[0];
  return year.length > 4;
}

function isCompleteDateValue(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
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
    const nextValue = e.target.value;
    if (yearSegmentTooLong(nextValue)) {
      revertToValue();
      return;
    }
    const previousValue = value ?? "";
    onChange(e);
    // Safari (and some WebKit builds) keep native date inputs visually "active" after a
    // calendar pick until focus moves elsewhere — blur once a full date is committed.
    // Skip when the value was already complete so keyboard segment edits on a populated field
    // do not jump focus to the next control mid-edit.
    if (
      isCompleteDateValue(nextValue) &&
      !isCompleteDateValue(previousValue)
    ) {
      requestAnimationFrame(() => {
        inputRef.current?.blur();
      });
    }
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
