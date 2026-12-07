"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, CalendarCheck, CheckCircle2, Globe, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { PublicShell } from "../../components/PublicShell";
import { useSiteText } from "../../components/SiteContent";
import { DEMO_MODE, fetchCenter, type Center } from "../../lib/api";
import { useRouteParam } from "../../lib/useRouteParam";

export default function CenterDetail() {
  const { tx, lang, ar } = useSiteText();
  const slug = useRouteParam("slug");
  const [center, setCenter] = useState<Center | null | undefined>(undefined);

  useEffect(() => {
    if (DEMO_MODE || !slug) return;
    let alive = true;
    fetchCenter(slug).then(c => { if (alive) setCenter(c); }).catch(() => { if (alive) setCenter(null); });
    return () => { alive = false; };
  }, [slug]);

  if (!center) {
    return <PublicShell><section className="page-hero"><div className="container"><h1>{center === undefined ? (ar ? "جاري تحميل المركز..." : "Loading center...") : (ar ? "المركز غير موجود" : "Center not found")}</h1>{center === null && <Link className="btn btn-light" href="/centers">{tx("centers.back")}</Link>}</div></section></PublicShell>;
  }

  const place = [center.city[lang], center.country[lang]].filter(Boolean).join("، ");
  const whatsapp = (center.whatsapp || "").replace(/\D/g, "");
  const website = center.website && !/^https?:\/\//i.test(center.website) ? `https://${center.website}` : center.website;
  const services = center.services.filter(s => s[lang]);

  return <PublicShell>
    <section className="center-hero">
      <img className="center-hero-photo" src={center.coverUrl || "/images/academy-syria-learning.webp"} alt="" />
      <div className="container center-hero-inner">
        <Link className="center-back" href="/centers"><ArrowRight className="back-arrow" />{tx("centers.back")}</Link>
        <div className="center-hero-head">
          <div className="center-hero-logo">{center.logoUrl ? <img src={center.logoUrl} alt={center.name[lang]} /> : <Building2 />}</div>
          <div>
            <span className="center-badge center-badge--static"><BadgeCheck />{tx("centers.badge")}</span>
            <h1>{center.name[lang]}</h1>
            <div className="detail-badges">{place && <span><MapPin />{place}</span>}{center.accreditedSince && <span><CalendarCheck />{ar ? `معتمد منذ ${center.accreditedSince}` : `Accredited since ${center.accreditedSince}`}</span>}</div>
          </div>
        </div>
      </div>
    </section>

    <div className="container detail-grid center-detail-grid">
      <article className="content-card">
        <h2>{tx("centers.about")}</h2>
        <p className="center-description">{center.description[lang] || center.summary[lang] || (ar ? "مركز تدريب معتمد من الأكاديمية الدولية للدراسات والتنمية." : "A training center accredited by I.A.R.D.")}</p>
        {services.length > 0 && <>
          <h2>{tx("centers.services")}</h2>
          <ul className="learn-list">{services.map((s, i) => <li key={i}><CheckCircle2 />{s[lang]}</li>)}</ul>
        </>}
        {center.mapUrl && <a className="btn btn-outline center-map-btn" href={center.mapUrl} target="_blank" rel="noreferrer"><Navigation />{tx("centers.map")}</a>}
      </article>

      <aside><div className="sticky-card center-contact">
        <h3>{tx("centers.contact")}</h3>
        <div className="facts">
          {center.address[lang] && <div><MapPin /><span>{ar ? "العنوان" : "Address"}<strong>{center.address[lang]}</strong></span></div>}
          {center.phone && <div><Phone /><span>{ar ? "الهاتف" : "Phone"}<strong><a href={`tel:${center.phone.replace(/\s/g, "")}`} dir="ltr">{center.phone}</a></strong></span></div>}
          {center.email && <div><Mail /><span>{ar ? "البريد" : "Email"}<strong><a href={`mailto:${center.email}`}>{center.email}</a></strong></span></div>}
          {website && <div><Globe /><span>{ar ? "الموقع الإلكتروني" : "Website"}<strong><a href={website} target="_blank" rel="noreferrer" dir="ltr">{center.website}</a></strong></span></div>}
        </div>
        {whatsapp && <a className="btn btn-whatsapp" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(ar ? `مرحباً، أريد الاستفسار عن ${center.name.ar}` : `Hello, I'd like to ask about ${center.name.en}`)}`} target="_blank" rel="noreferrer"><MessageCircle />{ar ? "تواصل عبر واتساب" : "Chat on WhatsApp"}</a>}
        {center.phone && <a className="btn btn-outline" href={`tel:${center.phone.replace(/\s/g, "")}`}><Phone />{ar ? "اتصل الآن" : "Call now"}</a>}
      </div></aside>
    </div>
  </PublicShell>;
}
