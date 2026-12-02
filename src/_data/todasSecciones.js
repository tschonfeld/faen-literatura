import { readFileSync } from "node:fs";
const site = JSON.parse(readFileSync(new URL("./site.json", import.meta.url)));
export default [...site.menu, ...site.literaturas];
