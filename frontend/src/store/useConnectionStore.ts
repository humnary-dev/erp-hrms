import { create } from "zustand";

export interface ConnectionState {
  /** True when backend is unreachable (connection refused, timed out, network down, 502/503) */
  isDisconnected: boolean;
  /** True while an active healthcheck ping is in-flight */
  isChecking: boolean;
  /** Timestamp (ms) of the last successful heartbeat / response */
  lastHeartbeatSuccessAt: number | null;
  /** Timestamp (ms) of the last heartbeat attempt */
  lastHeartbeatAt: number | null;
  /** Error message from the last failure */
  lastHeartbeatError: string | null;
  /** Number of consecutive failed heartbeat / request attempts */
  consecutiveFailures: number;

  // Actions
  setDisconnected: (disconnected: boolean, reason?: string) => void;
  onHeartbeatSuccess: () => void;
  onHeartbeatFailure: (error?: string) => void;
  setIsChecking: (isChecking: boolean) => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  isDisconnected: false,
  isChecking: false,
  lastHeartbeatSuccessAt: null,
  lastHeartbeatAt: null,
  lastHeartbeatError: null,
  consecutiveFailures: 0,

  setDisconnected: (disconnected: boolean, reason?: string) =>
    set((state) => {
      if (state.isDisconnected === disconnected) return {};
      return {
        isDisconnected: disconnected,
        lastHeartbeatError: reason ?? state.lastHeartbeatError,
        consecutiveFailures: disconnected ? Math.max(state.consecutiveFailures, 1) : 0,
      };
    }),

  onHeartbeatSuccess: () =>
    set({
      isDisconnected: false,
      lastHeartbeatSuccessAt: Date.now(),
      lastHeartbeatAt: Date.now(),
      lastHeartbeatError: null,
      consecutiveFailures: 0,
      isChecking: false,
    }),

  onHeartbeatFailure: (error?: string) =>
    set((state) => ({
      isDisconnected: true,
      lastHeartbeatAt: Date.now(),
      lastHeartbeatError: error ?? "Server unreachable",
      consecutiveFailures: state.consecutiveFailures + 1,
      isChecking: false,
    })),

  setIsChecking: (isChecking: boolean) => set({ isChecking }),
}));
