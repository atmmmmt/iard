"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Award, BookOpen, Building2, CheckCircle2, Globe2, HeartHandshake, Lightbulb, ShieldCheck, Target, Users, type LucideIcon } from "lucide-react";
import { CONTENT, type ContentKey } from "../lib/content";
import { apiAsset, apiFetch, DEMO_MODE } from "../lib/api";
import { useLanguage } from "./LanguageProvider";

export type SiteAppearance = {images?:Record<string,string>;icons?:Record<string,string>;hiddenSections?:string[]};
type Texts = Record<string,{ar?:string;en?:string;hidden?:boolean}>;
type SiteContentData={texts?:Texts;appearance?:SiteAppearance};
const CACHE_KEY = "iard-site-content-v2";
const Context = createContext<SiteContentData>({});
const icons:Record<string,LucideIcon>={book:BookOpen,users:Users,building:Building2,award:Award,shield:ShieldCheck,lightbulb:Lightbulb,globe:Globe2,target:Target,heart:HeartHandshake,check:CheckCircle2};

export function SiteContentProvider({children}:{children:ReactNode}) {
  const [data,setData]=useState<SiteContentData>({});
  useEffect(()=>{
    try {const cached=localStorage.getItem(CACHE_KEY);if(cached)setData(JSON.parse(cached));}catch{}
    if(DEMO_MODE)return;
    apiFetch<SiteContentData>("/settings/public",{cache:"no-store"}).then(next=>{
      setData(next);try{localStorage.setItem(CACHE_KEY,JSON.stringify(next));}catch{}
    }).catch(()=>{});
  },[]);
  return <Context.Provider value={data}>{children}</Context.Provider>;
}

export function useSiteText() {
  const {texts,appearance}=useContext(Context);
  const {lang}=useLanguage();
  const tx=useCallback((key:ContentKey)=>{
    const entry=texts?.[key]; if(entry?.hidden)return "";
    const override=entry?.[lang]; return override&&override.trim()?override:CONTENT[key][lang];
  },[texts,lang]);
  const image=useCallback((key:string,fallback:string)=>apiAsset(appearance?.images?.[key])||fallback,[appearance]);
  const icon=useCallback((key:string,fallback:LucideIcon):LucideIcon|null=>{
    const value=appearance?.icons?.[key];return value==="none"?null:(value&&icons[value])||fallback;
  },[appearance]);
  const visible=useCallback((key:string)=>!appearance?.hiddenSections?.includes(key),[appearance]);
  return useMemo(()=>({tx,lang,ar:lang==="ar",image,icon,visible}),[tx,lang,image,icon,visible]);
}
