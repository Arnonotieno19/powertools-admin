import { useEffect, useState } from "react";

const allowedSizes = new Set([10, 25, 50, 100]);

export default function usePageSizePreference(key, initialSize = 10) {
  const [pageSize, setPageSize] = useState(initialSize);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const storedSize = Number(window.localStorage.getItem(key));
        if (allowedSizes.has(storedSize)) setPageSize(storedSize);
      } catch {
        // Storage can be unavailable in private browsing; use the default.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [key]);

  function updatePageSize(value) {
    setPageSize(value);
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      // Keep the current session usable if preferences cannot be persisted.
    }
  }

  return [pageSize, updatePageSize];
}
