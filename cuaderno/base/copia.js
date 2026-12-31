// La copia de todo como archivo.
const dos = n => String(n).padStart(2, "0");
// La fecha es la local: de noche, la de UTC ya es la de mañana.
export const nombreCopia = (fecha = new Date()) => `cuaderno-faen-${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}.json`;

export function descargar(texto, nombre) {
  const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: nombre }).click();
  // Revocar enseguida puede cortar la descarga antes de que empiece.
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
