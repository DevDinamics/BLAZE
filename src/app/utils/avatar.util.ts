export function normalizarAvatarUrl(
  url?: string | null,
  fallback = 'assets/avatar-coach/avatar-hombre-1.webp'
): string {
  if (!url || !url.trim()) return fallback;
  // Si es una foto externa (ej. Google Auth), la dejamos intacta
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  // Si es un avatar local en .png, .jpg o .jpeg, lo pasamos a .webp al vuelo
  return url.replace(/\.(png|jpg|jpeg)$/i, '.webp');
}

function obtenerMs(raw: any): number | null {
  if (!raw) return null;
  if (typeof raw.toDate === 'function') return raw.toDate().getTime();
  if (typeof raw.seconds === 'number') return raw.seconds * 1000;
  const ms = new Date(raw).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function estaEnLinea(usuario: any): boolean {
  if (!usuario || usuario.enLinea !== true) return false;
  const fechaMs = obtenerMs(usuario.ultimaConexion);
  if (fechaMs === null) return false;
  return (Date.now() - fechaMs) < 45000; // Tolerancia de 45 segundos
}

export function textoEstadoConexion(usuario: any): string {
  if (estaEnLinea(usuario)) return 'En línea';
  const fechaMs = obtenerMs(usuario?.ultimaConexion);
  if (fechaMs === null) return 'Desconectado';

  const diffMin = Math.floor((Date.now() - fechaMs) / 60000);
  if (diffMin < 60) return `Hace ${Math.max(1, diffMin)} min`;
  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `Hace ${diffHoras} h`;
  return `Últ. vez ${new Date(fechaMs).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}`;
}