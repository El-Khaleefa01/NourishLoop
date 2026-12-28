"use client";

import { useEffect, type ReactNode } from "react";

export default function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const saved = window.localStorage.getItem("nourish-theme");
    document.documentElement.dataset.theme = saved === "dark" ? "dark" : "light";
  }, []);
  return children;
}
