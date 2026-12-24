"use client";
import { useEffect, useState } from "react";
import { api } from "./client";
import type { ConfigPublica } from "./types";

let cache: ConfigPublica | null = null;
let pedido: Promise<ConfigPublica> | null = null;

export function useConfig() {
  const [c, setC] = useState<ConfigPublica | null>(cache);
  useEffect(() => {
    if (cache) return;
    pedido ??= api<ConfigPublica>("/api/public", "config");
    pedido.then((r) => { cache = r; setC(r); }).catch(() => { pedido = null; });
  }, []);
  return c;
}
export function olvidarConfig() { cache = null; pedido = null; }
