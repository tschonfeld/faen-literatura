// Fotos en el dispositivo (IndexedDB), achicadas para el blog.
let abierta;
const base = () => abierta ||= new Promise((si, no) => {
  const p = indexedDB.open("faen", 1);
  p.onupgradeneeded = () => p.result.createObjectStore("fotos");
  p.onsuccess = () => si(p.result); p.onerror = () => no(p.error);
});
const pedir = async (modo, f) => { const db = await base(); return new Promise((si, no) => { const r = f(db.transaction("fotos", modo).objectStore("fotos")); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); }); };

export const fotosNavegador = {
  guardar: (id, blob) => pedir("readwrite", s => s.put(blob, id)),
  leer: id => pedir("readonly", s => s.get(id)).catch(() => undefined),
};

export async function achicar(archivo, lado = 1600) {
  const img = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const k = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((si, no) => c.toBlob(b => b ? si(b) : no(new Error("No se pudo leer la foto.")), "image/jpeg", 0.85));
}
