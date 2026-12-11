import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";

export interface ConfirmOptions {
  title: string;
  /** What will happen, in the user's terms: what changes where, and for whom. */
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** "error" for destructive actions, "warning" for outward-facing ones (e.g. messages to customers). */
  tone?: "primary" | "warning" | "error";
}

export interface PromptOptions extends ConfirmOptions {
  /** A text the user writes before confirming, e.g. the reason for a decision. */
  input: {
    label: string;
    placeholder?: string;
    helperText?: string;
    /** Minimum length; 0 = optional. */
    minLength?: number;
    maxLength?: number;
  };
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
/** Resolves with the text (possibly empty when optional), or null when cancelled. */
type Prompt = (options: PromptOptions) => Promise<string | null>;
type Answer = { ok: boolean; text: string };

const ConfirmContext = createContext<{ confirm: Confirm; prompt: Prompt } | null>(null);

/** One confirmation dialog for the whole app (UI production bar: confirm destructive or outward-facing actions). */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | PromptOptions | null>(null);
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);
  const resolver = useRef<((answer: Answer) => void) | null>(null);

  const ask = useCallback((next: ConfirmOptions | PromptOptions) => {
    resolver.current?.({ ok: false, text: "" }); // a newer request replaces an open one
    setText("");
    setTouched(false);
    setOptions(next);
    return new Promise<Answer>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const confirm = useCallback<Confirm>((next) => ask(next).then((answer) => answer.ok), [ask]);
  const prompt = useCallback<Prompt>((next) => ask(next).then((answer) => (answer.ok ? answer.text : null)), [ask]);

  const input = options && "input" in options ? options.input : null;
  const minLength = input?.minLength ?? 0;
  const tooShort = Boolean(input) && text.trim().length < minLength;

  const close = (ok: boolean) => {
    if (ok && tooShort) {
      setTouched(true);
      return;
    }
    resolver.current?.({ ok, text: text.trim() });
    resolver.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={{ confirm, prompt }}>
      {children}
      <Dialog open={Boolean(options)} onClose={() => close(false)} aria-labelledby="confirm-title" aria-describedby="confirm-message" maxWidth="sm" fullWidth>
        <DialogTitle id="confirm-title">{options?.title}</DialogTitle>
        <DialogContent>
          <Typography id="confirm-message" component="div" variant="body2" sx={{ color: "text.secondary" }}>
            {options?.message}
          </Typography>
          {input && (
            <TextField
              label={input.label}
              placeholder={input.placeholder}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onBlur={() => setTouched(true)}
              required={minLength > 0}
              error={touched && tooShort}
              helperText={
                touched && tooShort
                  ? `Write at least ${minLength} characters.`
                  : input.helperText ?? `${text.length}/${input.maxLength ?? 2000}`
              }
              slotProps={{ htmlInput: { maxLength: input.maxLength ?? 2000 } }}
              multiline
              minRows={3}
              fullWidth
              autoFocus
              sx={{ mt: 2 }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => close(false)}>{options?.cancelLabel ?? "Cancel"}</Button>
          <Button variant="contained" color={options?.tone ?? "primary"} onClick={() => close(true)} autoFocus={!input}>
            {options?.confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>
    </ConfirmContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm(): Confirm {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm needs a ConfirmProvider above it.");
  return context.confirm;
}

/** Confirm with a text, e.g. the reason for rejecting (see PromptOptions). */
// eslint-disable-next-line react-refresh/only-export-components
export function usePrompt(): Prompt {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("usePrompt needs a ConfirmProvider above it.");
  return context.prompt;
}
