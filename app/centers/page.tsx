"use client";

import { Building2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PublicShell } from "../components/PublicShell";
import { useSiteText } from "../components/SiteContent";
import { CenterCard } from "../components/CenterCard";
import { BrandLoader } from "../components/BrandLoader";
import { useCenters } from "../lib/useCenters";

export default function Centers() {
  const { tx, lang, ar } = useSiteText();
  const { centers, loading, error, retry } = useCenters();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("all");
  const cities = useMemo(() => [...new Set(centers.map(c => c.city[lang]).filter(Boolean))], [centers, lang]);
  const activeCity = cities.includes(city) ? city : "all";
  const items = centers.filter(c => (activeCity === "all" || c.city[lang] === activeCity) && `${c.name.ar} ${c.name.en} ${c.city[lang]}`.toLowerCase().includes(query.trim().toLowerCase()));

  return <PublicShell>
    <section className="page-hero"><div className="container">
      <span className="eyebrow">{tx("centers.hero.eyebrow")}</span>
      <h1>{tx("centers.hero.title")}</h1>
      <p>{tx("centers.hero.text")}</p>
      {centers.length > 0 && <div className="search-row"><Search /><input aria-label={tx("centers.search")} value={query} onChange={e => setQuery(e.target.value)} placeholder={tx("centers.search")} /></div>}
    </div></section>

    <section className="section centers-page" aria-busy={loading}><div className="container">
      {cities.length > 1 && <div className="chip-filter" role="group" aria-label={ar ? "المدينة" : "City"}>
        <button type="button" className={activeCity === "all" ? "active" : ""} onClick={() => setCity("all")}>{ar ? "كل المدن" : "All cities"}</button>
        {cities.map(c => <button type="button" key={c} className={activeCity === c ? "active" : ""} onClick={() => setCity(c)}>{c}</button>)}
      </div>}
      {loading ? <div className="course-load-state"><BrandLoader compact /></div>
        : error ? <div className="course-empty"><p>{ar ? "تعذر تحميل المراكز." : "Could not load centers."}</p><button className="btn btn-outline" onClick={retry}>{ar ? "إعادة المحاولة" : "Try again"}</button></div>
        : !items.length ? <div className="course-empty centers-empty"><Building2 /><p>{centers.length ? (ar ? "لا توجد نتائج مطابقة." : "No matching centers.") : tx("centers.empty")}</p></div>
        : <div className="center-grid">{items.map(center => <CenterCard center={center} key={center._id} />)}</div>}
    </div></section>
  </PublicShell>;
}
