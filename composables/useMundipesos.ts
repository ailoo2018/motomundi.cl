/** 12500 -> "12.500" */
export const formatMundipesos = (value: number) =>
  new Intl.NumberFormat('es-CL', { useGrouping: 'always', maximumFractionDigits: 0 } as any).format(Math.round(value || 0))
