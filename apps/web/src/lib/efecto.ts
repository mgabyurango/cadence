// Diferencias en diferencias para proporciones (METRICAS.md §3.1). Módulo puro: sirve en servidor y navegador.
//   efecto = (después − antes) del piloto − (después − antes) del control, en puntos porcentuales.
// IC 95 % con aproximación normal: las cuatro celdas son muestras independientes.

export type Celda = { n: number; casos: number }; // casos = respuestas con el desenlace (p. ej. no resuelto)
export type Efecto = {
  efecto: number; // puntos porcentuales; negativo = baja
  ic: [number, number];
  piloto: { antes: number; despues: number };
  control: { antes: number; despues: number };
  n: number;
  significativo: boolean; // el IC no cruza 0
};

const p = (c: Celda) => (c.n > 0 ? c.casos / c.n : NaN);
const v = (c: Celda) => (c.n > 0 ? (p(c) * (1 - p(c))) / c.n : NaN);

export function diferenciaEnDiferencias(pa: Celda, pd: Celda, ca: Celda, cd: Celda): Efecto | null {
  if ([pa, pd, ca, cd].some((c) => c.n < 30)) return null; // muy pocos datos para estimar
  const efecto = 100 * (p(pd) - p(pa) - (p(cd) - p(ca)));
  const ee = 100 * Math.sqrt(v(pa) + v(pd) + v(ca) + v(cd));
  const ic: [number, number] = [efecto - 1.96 * ee, efecto + 1.96 * ee];
  return {
    efecto,
    ic,
    piloto: { antes: 100 * p(pa), despues: 100 * p(pd) },
    control: { antes: 100 * p(ca), despues: 100 * p(cd) },
    n: pa.n + pd.n + ca.n + cd.n,
    significativo: ic[0] > 0 || ic[1] < 0,
  };
}
