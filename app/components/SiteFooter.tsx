"use client";

import Link from "next/link";
import { Camera, Globe2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSiteText } from "./SiteContent";

export function SiteFooter() {
  const { tx,image } = useSiteText();
  const phone = tx("footer.phone"), email = tx("footer.email"), whatsapp = tx("footer.whatsapp").replace(/\D/g, "");
  const facebook = tx("footer.facebook"), instagram = tx("footer.instagram");
  return <footer className="site-footer"><div className="container footer-grid">
    <div><div className="brand"><img src={image("brand.logo","/brand/iard-symbol.png")} alt="I.A.R.D" /><span><strong>I.A.R.D</strong></span></div><p>{tx("footer.about")}</p></div>
    <div><h4>{tx("footer.platformTitle")}</h4><Link href="/">{tx("nav.home")}</Link><Link href="/courses">{tx("nav.courses")}</Link><Link href="/centers">{tx("nav.centers")}</Link><Link href="/about">{tx("nav.about")}</Link><Link href="/verify">{tx("nav.verify")}</Link></div>
    <div><h4>{tx("footer.contactTitle")}</h4>
      {tx("footer.address")&&<span><MapPin /> {tx("footer.address")}</span>}
      {phone && <a href={`tel:${phone.replace(/\s/g, "")}`} dir="ltr"><Phone /> {phone}</a>}
      {email && <a href={`mailto:${email}`}><Mail /> {email}</a>}
    </div>
    <div><h4>{tx("footer.followTitle")}</h4><div className="socials">
      {facebook && <a href={facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Globe2 /></a>}
      {instagram && <a href={instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Camera /></a>}
      {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle /></a>}
    </div></div>
  </div><div className="container copyright">© {new Date().getFullYear()} I.A.R.D International Academy. {tx("footer.rights")}.</div></footer>;
}
