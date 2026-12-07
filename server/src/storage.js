import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";
import { config } from "./config.js";

export const databaseStorage = process.env.VERCEL === "1" || process.env.UPLOAD_STORAGE === "gridfs";
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "academyUploads" });
function filename(key) {
  if (typeof key !== "string" || !/^[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/.test(key) || key.includes("..") || key.startsWith("/")) throw new Error("Invalid upload key");
  return key;
}
const mime = key => ({".pdf":"application/pdf",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp"})[path.extname(key)] || "application/octet-stream";
export async function writeUpload(key, data) {
  key = filename(key);
  if (databaseStorage) {
    await pipeline(Readable.from([data]), bucket().openUploadStream(key, { metadata: { contentType: mime(key) } }));
  } else {
    const file = path.join(config.uploadDir,key);
    await fs.mkdir(path.dirname(file),{recursive:true});
    await fs.writeFile(file,data,{flag:"wx"});
  }
}
export async function deleteUpload(key) {
  key = filename(key);
  if (databaseStorage) {
    const file = await bucket().find({filename:key}).next();
    if (file) await bucket().delete(file._id);
  } else { await fs.unlink(path.join(config.uploadDir,key)).catch(()=>{}); }
}
export async function serveUpload(req,res,next) {
  try {
    let key;
    try { key = filename(decodeURIComponent(req.path.replace(/^\//,""))); }
    catch { return res.status(404).json({message:"File not found"}); }
    const file = await bucket().find({filename:key}).next();
    if (!file) return res.status(404).json({message:"File not found"});
    res.set("Content-Type",file.metadata?.contentType || mime(key));
    res.set("Content-Length",String(file.length));
    res.set("Cache-Control","public, max-age=604800");
    await pipeline(bucket().openDownloadStream(file._id),res);
  } catch(error) { if (!res.headersSent) next(error); else res.destroy(error); }
}
