import { useEffect, useState } from "react";

const KEY = "medgrid-demo";

/**
 * ?demo=1 turns on demo mode for the whole browser tab (sticky across navigation).
 * ?demo=0 turns it off. Read after mount to avoid hydration mismatches.
 */
export function useDemoMode(): boolean {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("demo");
    if (p === "1") sessionStorage.setItem(KEY, "1");
    if (p === "0") sessionStorage.removeItem(KEY);
    setDemo(sessionStorage.getItem(KEY) === "1");
  }, []);
  return demo;
}
