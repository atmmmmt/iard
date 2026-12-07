import mongoose from "mongoose";
import { config } from "./config.js";
let connecting;
export async function connectDatabase() {
  mongoose.set("strictQuery",true);
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connecting) connecting = mongoose.connect(config.mongoUri,{serverSelectionTimeoutMS:10000}).finally(()=>{ connecting=undefined; });
  await connecting;
  return mongoose.connection;
}
