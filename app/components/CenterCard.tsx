"use client";

import Link from "next/link";
import { ArrowLeft, BadgeCheck, Building2, MapPin } from "lucide-react";
import type { Center } from "../lib/api";
import { useSiteText } from "./SiteContent";

export function CenterCard({ center }: { center: Center }) {
  const { tx, lang } = useSiteText();
  const place = [center.city[lang], center.country[lang]].filter(Boolean).join("، ");
  return <Link className="center-card" href={`/centers/${center.slug}`}>
    <div className="center-cover">
      <img src={center.coverUrl || "/images/academy-syria-learning.webp"} width="1200" height="800" alt="" loading="lazy" />
      <span className="center-badge"><BadgeCheck />{tx("centers.badge")}</span>
    </div>
    <div className="center-body">
      <div className="center-logo">{center.logoUrl ? <img src={center.logoUrl} alt={center.name[lang]} width="120" height="120" loading="lazy" /> : <Building2 />}</div>
      <h3>{center.name[lang]}</h3>
      {place && <p className="center-place"><MapPin />{place}</p>}
      {center.summary[lang] && <p className="center-summary">{center.summary[lang]}</p>}
      <span className="center-link">{tx("centers.details")}<ArrowLeft className="direction-arrow" /></span>
    </div>
  </Link>;
}
