// Sincroniza con un archivo privado en el Drive de la persona (carpeta de datos de la app, scope drive.appdata).
// La usan el sitio instalado y la extensión; cada uno pasa su función token() (Google Identity o chrome.identity).
const API = "https://www.googleapis.com/drive/v3/files", SUBIR = "https://www.googleapis.com/upload/drive/v3/files";
import { unir } from "./modelo.js";

export function remotoDrive(token, pedir = (...a) => fetch(...a)) {
  let archivo = null;
  const llamar = async (url, op = {}) => {
    const r = await pedir(url, { ...op, headers: { ...op.headers, Authorization: "Bearer " + await token() } });
    if (!r.ok) throw new Error("Drive respondió " + r.status);
    return r;
  };
  const crear = async (nombre, blob) => {
    const f = new FormData();
    f.append("metadata", new Blob([JSON.stringify({ name: nombre, parents: ["appDataFolder"] })], { type: "application/json" }));
    f.append("file", blob);
    return (await (await llamar(SUBIR + "?uploadType=multipart&fields=id", { method: "POST", body: f })).json()).id;
  };
  const buscar = async () => {
    if (archivo) return archivo;
    const q = new URLSearchParams({ spaces: "appDataFolder", q: "name='faen.json'", orderBy: "createdTime", fields: "files(id)" });
    return archivo = (await (await llamar(API + "?" + q)).json()).files[0]?.id || null;
  };
  const traer = async () => { const id = await buscar(); return id ? (await (await llamar(`${API}/${id}?alt=media`)).json()).items : []; };
  return {
    traer,
    async enviar(items) {
      const blob = new Blob([JSON.stringify({ version: 1, items: unir(await traer(), items) })], { type: "application/json" });
      if (archivo) await llamar(`${SUBIR}/${archivo}?uploadType=media`, { method: "PATCH", body: blob });
      else archivo = await crear("faen.json", blob);
    },
    subirFoto: b => crear("foto.jpg", b),
    urlFoto: async id => URL.createObjectURL(await (await llamar(`${API}/${id}?alt=media`)).blob()),
  };
}
