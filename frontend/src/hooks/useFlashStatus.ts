"use client";

import { useState, useCallback } from "react";

export function useFlashStatus() {
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const flashSuccess = useCallback((msg: string) => {
    setErrorMsg("");
    setSuccessMsg(msg);
  }, []);

  const flashError = useCallback((msg: string) => {
    setSuccessMsg("");
    setErrorMsg(msg);
  }, []);

  const clearSuccess = useCallback(() => {
    setSuccessMsg("");
  }, []);

  const clearError = useCallback(() => {
    setErrorMsg("");
  }, []);

  const clear = useCallback(() => {
    setSuccessMsg("");
    setErrorMsg("");
  }, []);

  return {
    successMsg,
    errorMsg,
    flashSuccess,
    flashError,
    clearSuccess,
    clearError,
    clear,
  };
}
