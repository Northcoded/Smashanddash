// node shrink.mjs : makes block/assets/phone, the same pictures and models small enough for a phone's memory. Run it after changing anything in block/assets.
// Needs: npm i sharp @gltf-transform/core
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const need = createRequire(process.cwd() + '/'), sharp = need('sharp'), { NodeIO } = await import(need.resolve('@gltf-transform/core'));
const from = new URL('../../block/assets/', import.meta.url).pathname, to = from + 'phone/'; fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to);
const small = async (img, size, q) => sharp(img).resize(size, size, { fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' }).jpeg({ quality: q }).toBuffer();
for (const f of fs.readdirSync(from)) {
	if (/\.jpg$/.test(f)) fs.writeFileSync(to + f, await small(from + f, /_r\.jpg$/.test(f) ? 256 : 512, 80));
	if (/\.glb$/.test(f)) {
		const io = new NodeIO(), d = await io.read(from + f), mine = f === 'getaway.glb';
		for (const m of d.getRoot().listMaterials()) for (const [t, s] of [[m.getBaseColorTexture(), mine ? 1024 : 512], [m.getNormalTexture(), mine ? 512 : 256], [m.getMetallicRoughnessTexture(), 256], [m.getEmissiveTexture(), 256]]) if (t && !t.done) { t.done = true; t.setImage(new Uint8Array(await small(t.getImage(), s, 82))).setMimeType('image/jpeg'); }
		fs.writeFileSync(to + f, await io.writeBinary(d));
	}
	if (fs.existsSync(`${from}${f}/${f}.gltf`)) { // scanned building parts: same shapes, smaller pictures
		fs.mkdirSync(`${to}${f}/textures`, { recursive: true }); const j = JSON.parse(fs.readFileSync(`${from}${f}/${f}.gltf`)); for (const b of j.buffers) b.uri = `../../${f}/${b.uri}`; fs.writeFileSync(`${to}${f}/${f}.gltf`, JSON.stringify(j));
		for (const i of j.images) fs.writeFileSync(`${to}${f}/${i.uri}`, await small(`${from}${f}/${i.uri}`, 512, 80));
	}
}
