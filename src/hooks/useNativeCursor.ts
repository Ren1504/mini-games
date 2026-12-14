"use client";

import { useEffect } from "react";

/**
 * While the component is mounted, the pencil cursor steps aside for the
 * normal one (arrow, pointing hand, grab hand). See PencilCursor and the
 * "Cursor" rules in globals.css.
 */
export function useNativeCursor() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("native-cursor");
    return () => root.classList.remove("native-cursor");
  }, []);
}
