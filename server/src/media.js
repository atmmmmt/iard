import crypto from "node:crypto";
import { writeUpload, deleteUpload } from "./storage.js";

import sharp from "sharp";


const invalid = message => Object.assign(new Error(message), { status: 400 });

/**
 * Re-encode uploaded images as high-quality WebP (visually lossless, much smaller)
 * before anything touches the disk. specs: [[formField, targetField, maxWidth, maxHeight]].
 */
export async function saveImages(files = {}, folderName, specs) {
  const outputs = [];
  for (const [field, target, width, height] of specs) {
    const file = files[field]?.[0];
    if (!file) continue;
    try {
      const image = sharp(file.buffer, { limitInputPixels: 40_000_000, animated: false, failOn: "error" });
      const meta = await image.metadata();
      if ((meta.pages || 1) > 1 || !["jpeg", "png", "webp"].includes(meta.format)) throw new Error("unsupported");
      const data = await image.rotate()
        .resize({ width, height, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82, effort: 6, smartSubsample: true, alphaQuality: 90 })
        .toBuffer();
      outputs.push({ target, data });
    } catch {
      throw invalid(`${field} image is invalid or too large`);
    }
  }
  const now = new Date();
  const folder = `${folderName}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

  const written = [];
  const cleanup = async () => { await Promise.all(written.map(file => deleteUpload(file).catch(() => {}))); };
  const fields = {};
  try {

    for (const output of outputs) {
      const name = `${crypto.randomUUID()}.webp`;
      const file = `${folder}/${name}`;
      await writeUpload(file, output.data);
      written.push(file);
      fields[output.target] = `/uploads/${folder}/${name}`;
    }
  } catch (error) { await cleanup(); throw error; }
  return { fields, cleanup };
}

/** Delete a previously uploaded file by its public /uploads/... URL (never escapes the upload dir). */
export async function removeUpload(url) {
  if (!url || typeof url !== "string" || !url.startsWith("/uploads/")) return;
  await deleteUpload(url.slice("/uploads/".length)).catch(() => {});
}
