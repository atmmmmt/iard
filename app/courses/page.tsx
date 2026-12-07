"use client";

import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Clock3, Laptop, Layers, MapPin, Search, UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PublicShell } from "../components/PublicShell";
import { useSiteText } from "../components/SiteContent";
import { CourseLoadState } from "../components/CourseLoadState";
import { useCourses } from "../lib/useCourses";
import type { DeliveryMode } from "../lib/api";

const PAGE_SIZE = 6;
type ModeFilter = "all" | "online" | "offline";
const matchesMode = (mode: DeliveryMode | undefined, filter: ModeFilter) => filter === "all" || (mode || "offline") === filter || mode === "hybrid";

export default function Courses() {
  const { tx, lang, ar } = useSiteText();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [programType,setProgramType]=useState<"all"|"training"|"diploma">("all");
  const [mode, setMode] = useState<ModeFilter>("all");
  const [page, setPage] = useState(1);
  const { courses, loading, error, retry } = useCourses();

  const cats = useMemo(() => [...new Set(courses.map(c => c.category[lang]).filter(Boolean))], [lang, courses]);
  const activeCategory = cats.includes(cat) ? cat : "all";
  const items = useMemo(() => courses.filter(c => (programType==="all"||(c.programType||"training")===programType) && matchesMode(c.deliveryMode, mode) && (activeCategory === "all" || c.category[lang] === activeCategory) && `${c.title[lang]} ${c.code}`.toLowerCase().includes(query.toLowerCase())), [courses, activeCategory, lang, query, mode, programType]);
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const visibleItems = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const modeLabel = (m?: DeliveryMode) => m === "online" ? tx("courses.mode.online") : m === "hybrid" ? tx("courses.mode.hybrid") : tx("courses.mode.offline");
  const ModeIcon = ({ m }: { m?: DeliveryMode }) => m === "online" ? <Laptop /> : m === "hybrid" ? <Layers /> : <MapPin />;

  useEffect(() => { setPage(1); }, [query, activeCategory, mode, programType]);

  const modes: [ModeFilter, string][] = [["all", tx("courses.mode.all")], ["online", tx("courses.mode.online")], ["offline", tx("courses.mode.offline")]];

  return <PublicShell>
    <section className="page-hero"><div className="container"><span className="eyebrow">I.A.R.D ACADEMY</span><h1>{tx("courses.hero.title")}</h1><p>{tx("courses.hero.text")}</p><div className="search-row"><Search /><input aria-label={tx("courses.search")} value={query} onChange={e => setQuery(e.target.value)} placeholder={tx("courses.search")} /></div></div></section>

    <div className="container listing-layout">
      <aside className="filters">
        <h3>{tx("courses.type.title")}</h3>
        <div className="mode-switch">{(["all","training","diploma"] as const).map(type=><button type="button" key={type} className={programType===type?"active":""} aria-pressed={programType===type} onClick={()=>setProgramType(type)}>{tx(type==="all"?"courses.mode.all":type==="training"?"courses.type.training":"courses.type.diploma")}</button>)}</div>
        <h3>{tx("courses.mode.title")}</h3>
        <div className="mode-switch" role="group" aria-label={tx("courses.mode.title")}>{modes.map(([id, label]) => <button type="button" key={id} className={mode === id ? "active" : ""} aria-pressed={mode === id} onClick={() => setMode(id)}>{id === "online" ? <Laptop /> : id === "offline" ? <MapPin /> : <Layers />}{label}</button>)}</div>
        <h3>{tx("courses.categories")}</h3>
        <button className={activeCategory === "all" ? "active" : ""} onClick={() => setCat("all")}>{ar ? "كل التصنيفات" : "All categories"}</button>
        {cats.map(c => <button className={activeCategory === c ? "active" : ""} key={c} onClick={() => setCat(c)}>{c}</button>)}
      </aside>

      <section aria-busy={loading}>
        <div className="listing-top"><div><span className="eyebrow">{ar ? "دليل البرامج" : "PROGRAM CATALOG"}</span><strong aria-live="polite">{loading ? (ar ? "جارٍ تحميل البرامج…" : "Loading programs…") : (ar ? `تم العثور على ${items.length} دورات` : `${items.length} courses found`)}</strong></div>{pages > 1 && <small>{ar ? `الصفحة ${safePage} من ${pages}` : `Page ${safePage} of ${pages}`}</small>}</div>

        {loading || error || !items.length ? (!loading && !error && courses.length ? <div className="course-empty">{ar ? "لا توجد دورات مطابقة لهذا الفلتر." : "No courses match this filter."}</div> : <CourseLoadState loading={loading} error={error} retry={retry} />) : <>
          <div className="course-grid course-grid-modern">{visibleItems.map(c => <article className="course-card course-card-modern" key={c.slug}>
            <div className={`course-art art-${c.color}`}>
              <img className="course-photo" src={c.imageUrl || "/images/academy-syria-learning.webp"} width="1200" height="900" alt={c.title[lang]} loading="lazy" />
              <div className="course-image-overlay" />
              <span className="course-code">{c.code}</span>
              <span className={`mode-badge mode-${c.deliveryMode || "offline"}`}><ModeIcon m={c.deliveryMode} />{modeLabel(c.deliveryMode)}</span>
              <div className="course-book-icon"><BookOpen /></div>
            </div>
            <div className="course-body">
              <span className="pill">{c.category[lang]}</span> <span className="pill">{tx(c.programType==="diploma"?"courses.type.diploma":"courses.type.training")}</span>
              <h3>{c.title[lang]}</h3>
              <p>{c.summary[lang]}</p>
              <div className="course-meta course-meta-modern"><span><Clock3 />{c.duration[lang] || (ar ? "المدة تحدد لاحقاً" : "Duration TBA")}</span><span><UserRound />{c.trainer[lang] || (ar ? "المدرب يحدد لاحقاً" : "Trainer TBA")}</span></div>
              <Link className="course-details-link" href={`/courses/${c.slug}`}>{ar ? "عرض التفاصيل" : "View details"}<ArrowLeft className="direction-arrow" /></Link>
            </div>
          </article>)}</div>

          {pages > 1 && <nav className="pagination pagination-modern" aria-label={ar ? "صفحات الدورات" : "Course pages"}>
            <button type="button" disabled={safePage === 1} onClick={() => setPage(v => Math.max(1, v - 1))} aria-label={ar ? "السابق" : "Previous"}><ChevronRight /></button>
            {Array.from({ length: pages }, (_, i) => i + 1).map(n => <button type="button" className={safePage === n ? "active" : ""} onClick={() => setPage(n)} key={n}>{n}</button>)}
            <button type="button" disabled={safePage === pages} onClick={() => setPage(v => Math.min(pages, v + 1))} aria-label={ar ? "التالي" : "Next"}><ChevronLeft /></button>
          </nav>}
        </>}
      </section>
    </div>
  </PublicShell>;
}
