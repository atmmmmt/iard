"use client";

import Link from "next/link";
import { ArrowDown, ArrowLeft, Award, BookOpen, Building2, CheckCircle2, MapPin, Search, Users } from "lucide-react";
import { PublicShell } from "./components/PublicShell";
import { useSiteText } from "./components/SiteContent";
import { CourseLoadState } from "./components/CourseLoadState";
import { StatValue } from "./components/StatValue";
import { CenterCard } from "./components/CenterCard";
import { useCourses } from "./lib/useCourses";
import { useCenters } from "./lib/useCenters";

export default function Home() {
  const { tx, lang, ar, image, icon, visible } = useSiteText();
  const { courses, loading, error, retry } = useCourses();
  const { centers } = useCenters();
  const stats = [
    { icon: icon("home.stats.1",BookOpen), value: tx("home.stats.1.value"), label: tx("home.stats.1.label") },
    { icon: icon("home.stats.2",Users), value: tx("home.stats.2.value"), label: tx("home.stats.2.label") },
    { icon: icon("home.stats.3",Building2), value: tx("home.stats.3.value"), label: tx("home.stats.3.label") },
    { icon: icon("home.stats.4",Award), value: tx("home.stats.4.value"), label: tx("home.stats.4.label") },
  ];

  return <PublicShell>
    <section className="home-hero">
      <div className="container hero-layout">
      <div className="hero-copy">
        <span className="eyebrow hero-reveal">{tx("home.hero.eyebrow")}</span>
        <h1 className="hero-reveal">{tx("home.hero.titleStart")} <em>{tx("home.hero.titleHighlight")}</em></h1>
        <p className="hero-reveal">{tx("home.hero.text")}</p>
        <div className="hero-actions hero-reveal">
          <Link className="btn btn-primary" href="/courses"><BookOpen />{tx("home.hero.ctaCourses")}<ArrowLeft className="direction-arrow" /></Link>
          <Link className="btn btn-glass" href="/verify"><Search />{tx("home.hero.ctaVerify")}</Link>
        </div>
        <div className="hero-footnote hero-reveal"><span><span className="hero-rule" />{tx("home.hero.footnote")}</span><a href="#programs" className="scroll-cue" aria-label={ar ? "استكشف البرامج" : "Explore programs"}><ArrowDown size={18} /></a></div>
      </div>
      <div className="hero-visual hero-reveal"><picture className="hero-image"><source media="(max-width: 640px)" srcSet={image("home.hero.mobile",image("home.hero","/images/academy-syria-hero-mobile.webp"))} /><img src={image("home.hero","/images/academy-syria-hero.webp")} width="1448" height="1086" alt={ar ? "مشهد تعليمي توضيحي لدورة حاسوب في قاعة تدريب معاصرة" : "Illustrative computer course in a contemporary training classroom"} fetchPriority="high" /></picture><div className="hero-image-caption"><BookOpen size={20} /><span>{tx("home.hero.caption")}</span></div></div>
      </div>
    </section>

    {visible("home.stats")&&<section className="stats"><div className="container stats-grid">{stats.map(({ icon: Icon, value, label }, i) => <article key={i}>{Icon&&<span className="stat-icon"><Icon /></span>}<StatValue text={value} /><small>{label}</small></article>)}</div></section>}

    {visible("home.programs")&&<section className="section" id="programs"><div className="container">
      <div className="section-head"><div><span className="eyebrow">{tx("home.programs.eyebrow")}</span><h2>{tx("home.programs.title")}</h2></div><Link href="/courses">{tx("home.programs.link")}<ArrowLeft className="direction-arrow" /></Link></div>
      {loading || error || !courses.length ? <CourseLoadState loading={loading} error={error} retry={retry} /> : <div className="course-grid">{courses.slice(0, 3).map(c => <article className="course-card" key={c.slug}>
        <div className={`course-art art-${c.color}`}><img className="course-photo" src={c.imageUrl || "/images/academy-syria-learning.webp"} width="1200" height="900" alt="" loading="lazy" /><span>{c.code}</span><BookOpen /></div>
        <div className="course-body"><span className="pill">{c.category[lang]}</span><h3>{c.title[lang]}</h3><p>{c.summary[lang]}</p><Link href={`/courses/${c.slug}`}>{ar ? "التفاصيل" : "Details"}<ArrowLeft className="direction-arrow" /></Link></div>
      </article>)}</div>}
    </div></section>}

    {visible("home.journey")&&<section className="journey"><div className="container journey-grid">
      <div className="journey-visual"><img className="journey-photo" src={image("home.journey","/images/academy-syria-learning.webp")} width="1200" height="900" alt={ar ? "مشهد تعبيري للتعلّم التعاوني وتطوير المهارات" : "Illustrative scene of collaborative learning and skill development"} loading="lazy" /><div className="journey-caption"><span className="journey-caption-icon"><BookOpen /></span><div><small>{tx("home.journey.captionSmall")}</small><strong>{tx("home.journey.captionTitle")}</strong></div></div><span className="visual-index" aria-hidden="true">I.A.R.D / LEARNING</span></div>
      <div className="journey-copy"><span className="eyebrow">{tx("home.journey.eyebrow")}</span><h2>{tx("home.journey.title")}</h2>
        {[tx("home.journey.step1"), tx("home.journey.step2"), tx("home.journey.step3")].map((title, i) => <div className="step" key={i}><b>{String(i + 1).padStart(2, "0")}</b><div><strong>{title}</strong><p>{tx("home.journey.stepText")}</p></div></div>)}
        <Link className="btn btn-primary" href="/courses">{tx("home.journey.cta")}<ArrowLeft className="direction-arrow" /></Link>
      </div>
    </div></section>}

    {visible("home.centers")&&centers.length > 0 && <section className="section centers-home"><div className="container">
      <div className="section-head"><div><span className="eyebrow">{tx("home.centers.eyebrow")}</span><h2>{tx("home.centers.title")}</h2><p className="section-lead">{tx("home.centers.text")}</p></div><Link href="/centers">{tx("home.centers.link")}<ArrowLeft className="direction-arrow" /></Link></div>
      <div className="center-grid">{centers.slice(0, 3).map(center => <CenterCard center={center} key={center._id} />)}</div>
    </div></section>}

    {visible("home.location")&&<section className="section"><div className="container"><div className="center-heading"><span className="eyebrow">{tx("home.location.eyebrow")}</span><h2>{tx("home.location.title")}</h2><p>{tx("home.location.subtitle")}</p></div><div className="location-card"><div><span className="eyebrow"><MapPin /> {tx("home.location.badge")}</span><h2>{tx("home.location.city")}</h2><p>{tx("home.location.text")}</p>{[tx("home.location.point1"), tx("home.location.point2"), tx("home.location.point3")].map((item, i) => <span className="check" key={i}><CheckCircle2 />{item}</span>)}</div><div className="location-brand-panel"><img src={image("home.location","/brand/iard-logo.png")} width="320" height="240" alt="I.A.R.D Academy" loading="lazy" /><span><MapPin size={18} />{tx("home.location.city")}</span></div></div></div></section>}

    {visible("home.verify")&&<section className="verify-strip"><img className="verify-strip-photo" src={image("home.verify","/images/academy-syria-hero.webp")} width="1920" height="1080" alt="" loading="lazy" /><div className="container"><div><h2>{tx("home.strip.title")}</h2><p>{tx("home.strip.text")}</p></div><Link className="btn btn-light" href="/verify">{tx("home.strip.cta")}<Search /></Link></div></section>}
  </PublicShell>;
}
