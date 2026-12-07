"use client";

import { CalendarDays, Check, ClipboardList, Copy, Download, FileCheck2, FileText, Hash, Maximize2, Search, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { PublicShell } from "../components/PublicShell";
import { useSiteText } from "../components/SiteContent";
import { ImageLightbox } from "../components/ImageLightbox";
import { ApiError, apiAsset, apiFetch } from "../lib/api";

type Bi = { ar?: string; en?: string };
type LookupCert = { certificateNumber: string; courseTitle?: Bi; issueDate?: string; imageUrl?: string | null; fileUrl?: string; mimeType?: string; transcriptImageUrl?: string | null; transcriptFileUrl?: string | null };
type SearchType = "student" | "certificate" | "trainer";
type TrainerResult = { accreditationNumber:string; trainerName:Bi; trainingTitle:Bi; issueDate:string; expiryDate:string; imageUrl:string; status:"verified"|"expired"|"pending" };
type Lookup = { type: "student" | "certificate"; student: { studentId: string; fullName?: Bi }; certificates: LookupCert[] };

export default function Verify() {
  const { tx, lang, ar } = useSiteText();
  const [queries, setQueries] = useState<Record<SearchType,string>>({student:"",certificate:"",trainer:""});
  const [kind,setKind] = useState<SearchType>("student");
  const [trainer,setTrainer] = useState<TrainerResult|null>(null);
  const query = queries[kind];
  const setQuery = (value:string) => setQueries(old=>({...old,[kind]:value}));
  const [result, setResult] = useState<Lookup | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [viewer, setViewer] = useState<{ src: string; caption: string } | null>(null);
  const [copied, setCopied] = useState("");

  async function search(value: string, type: SearchType | "auto" = kind) {
    const q = value.trim();
    setError(""); setResult(null); setTrainer(null);
    if (!q) { setError(ar ? "أدخل الرقم المطلوب" : "Enter the requested number"); return; }
    setLoading(true);
    try {
      if(type === "trainer") setTrainer(await apiFetch<TrainerResult>(`/trainer-accreditations/${encodeURIComponent(q)}`));
      else {const data=await apiFetch<Lookup>(`/lookup?type=${type}&q=${encodeURIComponent(q)}`);setResult(data);setKind(data.type);setQueries(old=>({...old,[data.type]:q}));}
      history.replaceState(null, "", `?type=${type}&q=${encodeURIComponent(q)}`);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? (ar ? "محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً." : "Too many attempts, please wait a moment.") : e instanceof ApiError && e.status === 404 ? tx("verify.notFound") : (ar ? "تعذر الاتصال بالخادم. حاول مجدداً." : "Could not reach the server. Try again."));
    } finally { setLoading(false); }
  }

  // Shareable links: /verify?q=STU-123 runs the search on open.
  useEffect(() => {
    const params=new URLSearchParams(location.search); const q=params.get("q"); const raw=params.get("type");
    const type: SearchType | "auto"=raw==="trainer"||raw==="certificate"||raw==="student"?raw:"auto";
    if(q){if(type!=="auto"){setKind(type);setQueries(old=>({...old,[type]:q}));}search(q,type);}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => { e.preventDefault(); search(query); };
  const copy = (text: string) => { navigator.clipboard?.writeText(text).then(() => { setCopied(text); setTimeout(() => setCopied(""), 1800); }).catch(() => {}); };
  const name = result?.student.fullName?.[lang] || result?.student.fullName?.[ar ? "en" : "ar"];

  return <PublicShell>
    <section className="verify-hero lookup-hero"><div className="container">
      <span className="eyebrow"><ShieldCheck />{tx("verify.hero.eyebrow")}</span>
      <h1>{tx("verify.hero.title")}</h1>
      <p>{tx("verify.hero.text")}</p>
      <div className="verify-search-types" role="group" aria-label={ar?"نوع البحث":"Search type"}>{(["student","certificate","trainer"] as SearchType[]).map(type=><button type="button" className={kind===type?"active":""} aria-pressed={kind===type} disabled={loading} key={type} onClick={()=>{setKind(type);setResult(null);setTrainer(null);setError("");}}>{tx(type==="student"?"verify.search.student":type==="certificate"?"verify.search.certificate":"verify.search.trainer")}</button>)}</div>
      <form className="lookup-form" onSubmit={submit} role="search">
        <Search />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={tx(kind==="student"?"verify.search.student":kind==="certificate"?"verify.search.certificate":"verify.search.trainer")} aria-label={tx(kind==="student"?"verify.search.student":kind==="certificate"?"verify.search.certificate":"verify.search.trainer")} autoComplete="off" spellCheck={false} dir="auto" />
        <button className="btn btn-primary" disabled={loading}>{loading ? (ar ? "جاري البحث..." : "Searching...") : tx("verify.button")}</button>
      </form>
      <small className="lookup-hint">{tx("verify.hint")}</small>
    </div></section>

    <section className="verify-area lookup-area"><div className="container">
      {error && <div className="lookup-message lookup-message--error" role="alert"><FileCheck2 />{error}</div>}

      {result && <div className="lookup-results" aria-live="polite">
        <div className="lookup-student">
          <div className="lookup-student-icon"><UserRound /></div>
          <div><small>{tx("verify.result.student")}</small><strong dir="ltr">{result.student.studentId}</strong>{name && <span>{name}</span>}</div>
          <span className="verified lookup-verified"><ShieldCheck />{tx("verify.result.title")}</span>
        </div>

        <div className={`lookup-grid${result.certificates.length === 1 ? " lookup-grid--single" : ""}`}>{result.certificates.map(c => {
          const image = c.imageUrl ? apiAsset(c.imageUrl) : "";
          const file = apiAsset(c.fileUrl || c.imageUrl || "");
          const transcriptImage = c.transcriptImageUrl ? apiAsset(c.transcriptImageUrl) : "";
          const transcriptFile = apiAsset(c.transcriptFileUrl || c.transcriptImageUrl || "");
          const certCaption = `${tx("verify.result.number")}: ${c.certificateNumber}`;
          const transcriptCaption = `${ar ? "كشف العلامات" : "Grade transcript"} — ${c.certificateNumber}`;
          const title = c.courseTitle?.[lang] || c.courseTitle?.[ar ? "en" : "ar"];
          return <article className="lookup-card" key={c.certificateNumber}>
            <button type="button" className="lookup-image" onClick={() => image && setViewer({ src: image, caption: certCaption })} disabled={!image} aria-label={ar ? "عرض الشهادة بالحجم الكامل" : "View full certificate"}>
              {image ? <><img src={image} alt={`${tx("verify.result.number")} ${c.certificateNumber}`} loading="lazy" /><span className="lookup-zoom"><Maximize2 /></span></> : <span className="lookup-file"><FileText />PDF</span>}
            </button>
            <div className="lookup-info">
              {title && <h3>{title}</h3>}
              <div className="lookup-number"><span><Hash />{tx("verify.result.number")}</span><strong dir="ltr">{c.certificateNumber}</strong><button type="button" onClick={() => copy(c.certificateNumber)} aria-label={ar ? "نسخ رقم الشهادة" : "Copy certificate number"}>{copied === c.certificateNumber ? <Check /> : <Copy />}</button></div>
              {c.issueDate && <p className="lookup-date"><CalendarDays />{tx("verify.result.date")}: {new Date(c.issueDate).toLocaleDateString(ar ? "ar-SY" : "en-GB")}</p>}
              <div className="lookup-actions">
                {image && <button type="button" className="btn btn-primary" onClick={() => setViewer({ src: image, caption: certCaption })}><Maximize2 />{ar ? "عرض الشهادة" : "View certificate"}</button>}
                {file && <a className="btn btn-outline" href={file} target="_blank" rel="noreferrer" download><Download />{ar ? "تحميل" : "Download"}</a>}
              </div>
              {(transcriptImage || transcriptFile) && <div className="lookup-actions lookup-actions--transcript">
                {transcriptImage
                  ? <button type="button" className="btn btn-outline" onClick={() => setViewer({ src: transcriptImage, caption: transcriptCaption })}><ClipboardList />{ar ? "كشف العلامات" : "Grade transcript"}</button>
                  : <a className="btn btn-outline" href={transcriptFile} target="_blank" rel="noreferrer"><ClipboardList />{ar ? "كشف العلامات" : "Grade transcript"}</a>}
                {transcriptFile && <a className="btn btn-outline" href={transcriptFile} target="_blank" rel="noreferrer" download><Download />{ar ? "تحميل الكشف" : "Download transcript"}</a>}
              </div>}
            </div>
          </article>;
        })}</div>
      </div>}

      {trainer&&<div className="lookup-results" aria-live="polite"><article className="lookup-card trainer-result"><button type="button" className="lookup-image" onClick={()=>setViewer({src:apiAsset(trainer.imageUrl),caption:trainer.accreditationNumber})}><img src={apiAsset(trainer.imageUrl)} alt={trainer.accreditationNumber}/><span className="lookup-zoom"><Maximize2/></span></button><div className="lookup-info"><span className={trainer.status==="verified"?"verified":"status draft"}>{trainer.status==="verified"?tx("verify.trainer.valid"):trainer.status==="expired"?tx("verify.trainer.expired"):tx("verify.trainer.pending")}</span><h3>{trainer.trainerName[lang]||trainer.trainerName.ar||trainer.trainerName.en}</h3><p>{trainer.trainingTitle[lang]||trainer.trainingTitle.ar||trainer.trainingTitle.en}</p><p><strong>{tx("verify.search.trainer")}: </strong><span dir="ltr">{trainer.accreditationNumber}</span></p><p>{tx("verify.result.date")}: {new Date(trainer.issueDate).toLocaleDateString(ar?"ar-SY":"en-GB",{timeZone:"UTC"})}</p><p>{tx("verify.trainer.expiry")}: {new Date(trainer.expiryDate).toLocaleDateString(ar?"ar-SY":"en-GB",{timeZone:"UTC"})}</p><a className="btn btn-outline" href={apiAsset(trainer.imageUrl)} target="_blank" rel="noreferrer"><Download/>{ar?"فتح الصورة":"Open image"}</a></div></article></div>}
      {!result && !trainer && !error && <div className="container trust"><h2>{tx("verify.trust.title")}</h2><div className="trust-grid">{[[ShieldCheck, tx("verify.trust.1")], [Sparkles, tx("verify.trust.2")], [FileCheck2, tx("verify.trust.3")]].map(([Icon, title], i) => { const I = Icon as typeof ShieldCheck; return <article key={i}><I /><h3>{title as string}</h3><p>{tx("verify.trust.text")}</p></article>; })}</div></div>}
    </div></section>

    {viewer && <ImageLightbox src={viewer.src} alt={viewer.caption} caption={viewer.caption} closeLabel={ar ? "إغلاق" : "Close"} onClose={() => setViewer(null)} />}
  </PublicShell>;
}
