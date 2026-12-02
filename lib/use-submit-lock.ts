"use client";

import { useRef } from "react";

/**
 * Guard sinkron untuk mencegah aksi submit berjalan dua kali sebelum React
 * sempat merender status pending.
 */
export function useSubmitLock() {
  const locked = useRef(false);

  return {
    tryLock() {
      if (locked.current) return false;
      locked.current = true;
      // Jaring pengaman: lepas otomatis bila aksi gagal sebelum UI re-render.
      setTimeout(() => {
        locked.current = false;
      }, 2000);
      return true;
    },
    release() {
      locked.current = false;
    },
  };
}
