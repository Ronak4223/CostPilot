"use client";

/**
 * The form state lives in a tiny store that mirrors itself into the browser's localStorage.
 * That is what makes the form survive a page refresh.
 *
 * Limitations (also listed in the README): localStorage is per browser and per device, can be cleared by
 * the user, and is unavailable in some private-browsing modes. If it fails we silently keep working in memory.
 */
import { useSyncExternalStore } from "react";
import { emptyFormState, formStateSchema, type FormState } from "@/lib/draft";

const STORAGE_KEY = "costpilot:form:v1";

let state: FormState | null = null;
const listeners = new Set<() => void>();
const SERVER_STATE: FormState = { version: 1, workloads: [], assumptions: { meterlineDiscountPct: 20, deepseekPeakSharePct: 20.8 }, reviewPending: false, intakeNotes: [], calculated: false };

function load(): FormState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = formStateSchema.safeParse(JSON.parse(raw));
      if (parsed.success && parsed.data.workloads.length > 0) return parsed.data;
    }
  } catch {
    /* storage blocked or corrupted: fall through to a fresh form */
  }
  return emptyFormState();
}

export function getFormState(): FormState {
  if (state === null) state = load();
  return state;
}

export function setFormState(update: FormState | ((current: FormState) => FormState)): void {
  const next = typeof update === "function" ? update(getFormState()) : update;
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore: the form still works for this visit */
  }
  listeners.forEach((listener) => listener());
}

/** Test helper: forget the in-memory copy so the next read loads from localStorage again (like a page reload). */
export function forgetStoreCacheForTests(): void {
  state = null;
}

export function resetFormState(): void {
  setFormState(emptyFormState());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current form state in React. On the server (and during hydration) it is an empty placeholder. */
export function useFormState(): FormState {
  return useSyncExternalStore(subscribe, getFormState, () => SERVER_STATE);
}

/** false while the page is rendering on the server / hydrating, true once the browser has taken over. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
