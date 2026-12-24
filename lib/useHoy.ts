"use client";
import { useSyncExternalStore } from "react";
import { hoyStr } from "./config";

const nada = () => () => {};
export function useHoy() {
  return useSyncExternalStore(nada, hoyStr, () => null);
}
