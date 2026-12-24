// Menús que suben desde abajo, y los dibujos de los botones.
const DIBUJOS = {
  volver: "M15 5l-7 7 7 7", cerrar: "M6 6l12 12M18 6L6 18", mas: "M12 5v.01M12 12v.01M12 19v.01",
  buscar: "M17 11a6 6 0 1 1-12 0a6 6 0 0 1 12 0M15.500 15.500L20 20", guardar: "M12 19V5M6 11l6-6 6 6",
  mapa: "M12 2.500Q13.300 10.700 21.500 12 13.300 13.300 12 21.500 10.700 13.300 2.500 12 10.700 10.700 12 2.500Z",
  foto: "M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M15.500 13.500a3.500 3.500 0 1 1-7 0a3.500 3.500 0 0 1 7 0",
  pregunta: "M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0M9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100 1-1.100 1.800M12 17v.01",
  outline: "M9 6h11M9 12h11M9 18h11M4.500 6v.01M4.500 12v.01M4.500 18v.01", enviar: "M4 11.500L20 5l-6 15-3-6.500z",
};
export const dibujo = n => `<svg class="cua-dibujo" viewBox="0 0 24 24" aria-hidden="true"><path d="${DIBUJOS[n]}"/></svg>`;
export const cabecera = titulo => `<div class="cua-cab"><h2 tabindex="-1">${titulo}</h2><button type="button" class="cua-ic" data-cierra aria-label="Cerrar">${dibujo("cerrar")}</button></div>`;

// Abre y cierra las [data-hoja] de `caja`. En pantallas anchas esas partes están siempre a la vista (cuaderno.css) y abrir no hace nada.
export function hojas(caja) {
  const velo = caja.querySelector(".cua-velo");
  let abierta = null, vigia = null, vuelve = null;
  const tecla = e => { if (e.key === "Escape") cerrar(); };
  function cerrar() {
    if (!abierta) return;
    const foco = abierta.contains(document.activeElement) || document.activeElement === document.body;
    abierta.classList.remove("abierta"); abierta = null; velo.hidden = true;
    vigia?.destroy(); vigia = null; removeEventListener("keydown", tecla);
    if (foco && vuelve?.isConnected) vuelve.focus({ preventScroll: true });
  }
  function abrir(nombre) {
    const h = caja.querySelector(`[data-hoja="${nombre}"]`); if (h === abierta) return;
    cerrar(); h.classList.add("abierta");
    if (getComputedStyle(h).position !== "fixed") return h.classList.remove("abierta");
    vuelve = document.activeElement; abierta = h; velo.hidden = nombre === "traba";
    // El botón Atrás del celular cierra el menú en vez de salir de la pantalla.
    if (globalThis.CloseWatcher) { vigia = new CloseWatcher(); vigia.onclose = cerrar; } else addEventListener("keydown", tecla);
    h.querySelector("h2").focus({ preventScroll: true });
  }
  caja.addEventListener("click", e => {
    const b = e.target.closest("[data-abre]"); if (b) abrir(b.dataset.abre);
    if (e.target === velo || e.target.closest("[data-cierra]")) cerrar();
  });
  return { abrir, cerrar };
}
