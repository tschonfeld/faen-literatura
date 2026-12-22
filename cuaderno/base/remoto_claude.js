// Sincroniza cuando el sitio corre como página de Claude: un documento por ítem, en el espacio privado de la persona.
export async function remotoClaude(claude = globalThis.claude) {
  if (!claude?.use) return null;
  const [db, user, assets] = await Promise.all(["db", "user", "assets"].map(n => claude.use(n)));
  if (!db || !user) return null;
  const id = await user.id();
  if (!id) return null;
  const col = db.collection("data/users/" + id);
  const datos = s => s.docs.map(d => d.data());
  return {
    traer: async () => datos(await col.get()),
    enviar: async items => { for (const x of items) await col.doc(x.id).set(JSON.parse(JSON.stringify(x))); },
    escuchar: f => col.onSnapshot(s => f(datos(s)), e => console.warn("Sin avisos del otro dispositivo", e)),
    ...(assets && { subirFoto: async b => (await assets.upload(b)).id, urlFoto: i => "/_blob/" + i }),
  };
}
