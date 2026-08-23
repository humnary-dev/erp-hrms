"use client";

import React, { useState, useEffect } from "react";

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: number | undefined | null;
  onChange: (value: number) => void;
  allowEmptyOnBlur?: boolean;
}

export default function NumericInput({
  value,
  onChange,
  className,
  allowEmptyOnBlur = false,
  min,
  max,
  step,
  onBlur,
  ...props
}: NumericInputProps) {
  const [text, setText] = useState<string>(value !== undefined && value !== null ? String(value) : "");

  useEffect(() => {
    const currentNum = parseFloat(text);
    if (value !== undefined && value !== null && (isNaN(currentNum) || currentNum !== value)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText(String(value));
    } else if ((value === undefined || value === null) && text !== "") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setText("");
    }
  }, [value, text]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newText = e.target.value;
    setText(newText);

    if (newText.trim() === "") {
      if (!allowEmptyOnBlur) {
        onChange(0);
      }
      return;
    }

    const parsed = parseFloat(newText);
    if (!isNaN(parsed) && isFinite(parsed)) {
      onChange(parsed);
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (text.trim() === "" || isNaN(parseFloat(text))) {
      if (allowEmptyOnBlur) {
        setText("");
      } else {
        setText(value !== undefined && value !== null ? String(value) : "0");
      }
    }
    if (onBlur) {
      onBlur(e);
    }
  };

  return (
    <input
      type="number"
      value={text}
      onChange={handleChange}
      onBlur={handleBlur}
      min={min}
      max={max}
      step={step}
      className={className}
      {...props}
    />
  );
}
