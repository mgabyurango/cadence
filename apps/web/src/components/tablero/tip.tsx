"use client";

// Tooltip flotante que sigue al mouse (position: fixed, nunca lo recorta un contenedor con scroll).

import { createContext, useCallback, useContext, useState } from "react";

type Estado = { x: number; y: number; contenido: React.ReactNode } | null;
const Ctx = createContext<{ mostrar: (e: React.MouseEvent, c: React.ReactNode) => void; ocultar: () => void }>({
  mostrar: () => {},
  ocultar: () => {},
});

export function ProveedorTip({ children }: { children: React.ReactNode }) {
  const [tip, setTip] = useState<Estado>(null);
  const mostrar = useCallback((e: React.MouseEvent, contenido: React.ReactNode) => setTip({ x: e.clientX, y: e.clientY, contenido }), []);
  const ocultar = useCallback(() => setTip(null), []);
  const izquierda = tip && typeof window !== "undefined" && tip.x > window.innerWidth - 300;
  return (
    <Ctx.Provider value={{ mostrar, ocultar }}>
      {children}
      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-50 max-w-xs rounded-lg bg-[#1E2235] px-3 py-2 text-xs leading-relaxed text-white shadow-xl"
          style={{ top: tip.y + 14, ...(izquierda ? { right: window.innerWidth - tip.x + 14 } : { left: tip.x + 14 }) }}
        >
          {tip.contenido}
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useTip = () => useContext(Ctx);
