import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";

export interface ConfirmOptions {
  title: string;
  /** What will happen, in the user's terms: what changes where, and for whom. */
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** "error" for destructive actions, "warning" for outward-facing ones (e.g. messages to customers). */
  tone?: "primary" | "warning" | "error";
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** One confirmation dialog for the whole app (UI production bar: confirm destructive or outward-facing actions). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((answer: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>((next) => {
    resolver.current?.(false); // a newer request replaces an open one
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (answer: boolean) => {
    resolver.current?.(answer);
    resolver.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={Boolean(options)} onClose={() => close(false)} aria-labelledby="confirm-title" aria-describedby="confirm-message" maxWidth="sm" fullWidth>
        <DialogTitle id="confirm-title">{options?.title}</DialogTitle>
        <DialogContent>
          <Typography id="confirm-message" component="div" variant="body2" sx={{ color: "text.secondary" }}>
            {options?.message}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => close(false)}>{options?.cancelLabel ?? "Cancel"}</Button>
          <Button variant="contained" color={options?.tone ?? "primary"} onClick={() => close(true)} autoFocus>
            {options?.confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm needs a ConfirmProvider above it.");
  return confirm;
}
