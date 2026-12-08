export const clp = (n: number | null | undefined) =>
  n == null ? '—' : '$' + Math.round(Number(n)).toLocaleString('es-CL');

export const daysAgo = (d: string | null | undefined) => {
  if (!d) return null;
  return Math.floor((Date.now() - new Date(d + 'T00:00:00').getTime()) / 86_400_000);
};

// Nombre que ve Bruno para cada fuente: Marketplace se muestra como "Facebook".
export const sourceLabel = (s: string) =>
  s === 'marketplace' ? 'Facebook' : s === 'market19' ? 'Market19' : s;
