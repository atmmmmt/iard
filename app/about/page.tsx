"use client";

import Link from "next/link";
import { ArrowLeft, Award, BookOpen, Building2, CheckCircle2, Compass, Eye, HeartHandshake, Lightbulb, MessageCircle, ShieldCheck, Target, Users } from "lucide-react";
import { PublicShell } from "../components/PublicShell";
import { useSiteText } from "../components/SiteContent";
import { StatValue } from "../components/StatValue";

export default function About() {
  const { tx,image,icon,visible } = useSiteText();
  const whatsapp = tx("footer.whatsapp").replace(/\D/g, "");
  const values = [
    { icon: icon("about.values.1",Award), title: tx("about.values.1.title"), text: tx("about.values.1.text") },
    { icon: icon("about.values.2",Lightbulb), title: tx("about.values.2.title"), text: tx("about.values.2.text") },
    { icon: icon("about.values.3",ShieldCheck), title: tx("about.values.3.title"), text: tx("about.values.3.text") },
    { icon: icon("about.values.4",HeartHandshake), title: tx("about.values.4.title"), text: tx("about.values.4.text") },
  ];
  const stats = [
    { icon: icon("home.stats.1",BookOpen), value: tx("home.stats.1.value"), label: tx("home.stats.1.label") },
    { icon: icon("home.stats.2",Users), value: tx("home.stats.2.value"), label: tx("home.stats.2.label") },
    { icon: icon("home.stats.3",Building2), value: tx("home.stats.3.value"), label: tx("home.stats.3.label") },
    { icon: icon("home.stats.4",Award), value: tx("home.stats.4.value"), label: tx("home.stats.4.label") },
  ];

  return <PublicShell>
    <section className="about-hero">
      <div className="container about-hero-inner">
        <span className="eyebrow">{tx("about.hero.eyebrow")}</span>
        <h1>{tx("about.hero.title")}</h1>
        <p>{tx("about.hero.text")}</p>
      </div>
    </section>

    {visible("about.story")&&<section className="section about-story"><div className="container about-story-grid">
      <div className="about-story-visual">
        <img src={image("about.story","/images/academy-syria-learning.webp")} width="1200" height="900" alt="" loading="lazy" />
        <div className="about-story-badge"><img src={image("brand.logo","/brand/iard-symbol.png")} alt="" width="52" height="52" /><div><strong>I.A.R.D</strong><small>{tx("brand.tagline")}</small></div></div>
      </div>
      <div className="about-story-copy">
        <span className="eyebrow">{tx("about.story.eyebrow")}</span>
        <h2>{tx("about.story.title")}</h2>
        <p>{tx("about.story.text1")}</p>
        <p>{tx("about.story.text2")}</p>
      </div>
    </div></section>}

    {visible("about.mission")&&<section className="about-mv"><div className="container about-mv-grid">
      <article className="about-mv-card"><span><Target /></span><h3>{tx("about.mission.title")}</h3><p>{tx("about.mission.text")}</p></article>
      <article className="about-mv-card about-mv-card--dark"><span><Eye /></span><h3>{tx("about.vision.title")}</h3><p>{tx("about.vision.text")}</p></article>
    </div></section>}

    {visible("about.stats")&&<section className="stats about-stats"><div className="container stats-grid">{stats.map(({ icon: Icon, value, label }, i) => <article key={i}>{Icon&&<span className="stat-icon"><Icon /></span>}<StatValue text={value} /><small>{label}</small></article>)}</div></section>}

    {visible("about.values")&&<section className="section"><div className="container">
      <div className="center-heading"><span className="eyebrow"><Compass size={14} /> I.A.R.D</span><h2>{tx("about.values.title")}</h2></div>
      <div className="about-values">{values.map(({ icon: Icon, title, text }, i) => <article key={i}><span className="about-value-index">{String(i + 1).padStart(2, "0")}</span>{Icon&&<Icon />}<h3>{title}</h3><p>{text}</p></article>)}</div>
    </div></section>}

    {visible("about.why")&&<section className="about-why"><div className="container about-why-grid">
      <div><span className="eyebrow">{tx("about.why.eyebrow")}</span><h2>{tx("about.why.title")}</h2></div>
      <ul>{[tx("about.why.1"), tx("about.why.2"), tx("about.why.3"), tx("about.why.4")].map((item, i) => <li key={i}><CheckCircle2 />{item}</li>)}</ul>
    </div></section>}

    {visible("about.cta")&&<section className="about-cta"><div className="container about-cta-inner">
      <div><h2>{tx("about.cta.title")}</h2><p>{tx("about.cta.text")}</p></div>
      <div className="about-cta-actions">
        <Link className="btn btn-light" href="/courses"><BookOpen />{tx("about.cta.button")}<ArrowLeft className="direction-arrow" /></Link>
        {whatsapp && <a className="btn btn-glass" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a>}
      </div>
    </div></section>}
  </PublicShell>;
}
