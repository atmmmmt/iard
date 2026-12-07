import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

// Permit only the exact inline boot scripts generated into trusted static HTML.
export function setStaticHtmlCsp(res,file) {
  if (!file.endsWith(".html")) return;
  const policy=String(res.getHeader("Content-Security-Policy")||"");
  if (!policy.includes("script-src 'self'")) return;
  const source=readFileSync(file,"utf8").replace(/\r\n?/g,"\n");
  const hashes=new Set();
  for(const match of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    if(match[1])hashes.add("'sha256-"+createHash("sha256").update(match[1],"utf8").digest("base64")+"'");
  }
  res.setHeader("Content-Security-Policy",policy.replace("script-src 'self'","script-src 'self' "+[...hashes].join(" ")));
}