"use client";

import { Activity, Award, BookOpen, Building2, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, FolderTree, Gauge, Edit3, Globe2, Image as ImageIcon, Languages, Library, LogOut, Plus, RotateCcw, Save, Settings, ShieldCheck, Trash2, Upload, UserRound, Users, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "../components/LanguageProvider";
import { ImageLightbox } from "../components/ImageLightbox";
import { apiAsset, apiFetch } from "../lib/api";
import { CONTENT, CONTENT_GROUPS, type ContentGroup, type ContentKey } from "../lib/content";

type Lang = "ar" | "en";
type Bi = { ar?: string; en?: string };
type Section = "overview" | "categories" | "courses" | "records" | "trainers" | "centers" | "students" | "certificates" | "content" | "appearance" | "media" | "admins" | "activity" | "settings";
type List<T> = { items: T[]; pagination: { page: number; pages: number; total: number; limit?: number } };
type Category = { _id: string; name: Bi; slug: string; active: boolean; sortOrder?: number };
type Course = { _id: string; code: string; slug: string; title?: Bi; category?: Bi | string; categoryId?: string; duration?: string; instructor?: { name?: string }; status: string; imageUrl?: string; certificateSampleUrl?: string; curriculum?: Bi[]; description?: Bi; details?: Bi; learningOutcomes?: Bi[]; deliveryMode?: string; programType?: "training" | "diploma" };
type Student = { _id: string; studentId: string; fullName?: Bi; email?: string; phone?: string; city?: Bi; status: string; publicProfile?: boolean };
type Cert = { _id: string; certificateNumber: string; courseTitle?: Bi; issueDate: string; status: string; optimizedImageUrl?: string };
type Audit = { _id: string; action: string; entity?: string; entityId?: string; ip?: string; createdAt: string };
type AdminUser = { _id: string; name: string; email: string; role: string; active: boolean; lastLoginAt?: string };
type SiteSettings = { academyName?: Bi; tagline?: Bi; about?: Bi; contact?: { email?: string; phone?: string; whatsapp?: string; address?: Bi }; social?: { facebook?: string; instagram?: string; linkedin?: string } };

const nav: [Section, typeof Gauge, string, string][] = [
  ["overview", Gauge, "نظرة عامة", "Overview"],
  ["categories", FolderTree, "التصنيفات", "Categories"],
  ["courses", BookOpen, "البرامج والدبلومات", "Programs & Diplomas"],
  ["records", Users, "الطلاب والشهادات", "Students & Certificates"],
  ["trainers", Award, "اعتمادات المدربين", "Trainer Accreditations"],
  ["centers", Building2, "المراكز المعتمدة", "Accredited Centers"],
  ["content", Globe2, "نصوص الموقع", "Website Texts"],
  ["appearance", ImageIcon, "صور وأيقونات الموقع", "Website Appearance"],
  // Replaced by "records" (student number + certificate image): ["students", ...], ["certificates", Award, ...]. Hidden: ["media", Library, ...]
  ["admins", ShieldCheck, "المدراء والصلاحيات", "Administrators"],
  ["activity", Activity, "سجل النشاط", "Activity Log"],
  ["settings", Settings, "الإعدادات", "Settings"],
];

const t = (lang: Lang, ar: string, en: string) => lang === "ar" ? ar : en;
const fmtDate = (v?: string) => v ? new Date(v).toLocaleDateString("en-GB") : "—";
const errMsg = (e: unknown) => e instanceof Error ? e.message : "Request failed";
const biValue = (value: Bi | string | undefined, lang: Lang) => typeof value === "string" ? value : value?.[lang] || value?.[lang === "ar" ? "en" : "ar"] || "—";

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    apiFetch<T>(path).then(d => { setData(d); setError(""); }).catch(e => setError(errMsg(e)));
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}

export default function Admin() {
  const { lang, toggle } = useLanguage();
  const router = useRouter();
  const [section, setSection] = useState<Section>("overview");
  const [toast, setToast] = useState("");
  const [me, setMe] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    let alive = true;
    apiFetch<{ user: { name: string; role: string } }>("/auth/me").then(r => { if (alive) setMe(r.user); }).catch(() => router.replace("/admin/login"));
    return () => { alive = false; };
  }, [router]);

  async function logout() {
    try { await apiFetch("/auth/logout", { method: "POST" }); } catch {}
    router.push("/admin/login");
  }

  const notify = (text: string) => { setToast(text); setTimeout(() => setToast(""), 3000); };
  if (!me) return <main className="admin-shell" />;

  return <main className="admin-shell">
    <aside className="admin-sidebar"><div className="admin-brand"><img src="/brand/iard-symbol.png" alt="" /><strong>I.A.R.D</strong></div><nav>{nav.map(([id, Icon, ar, en]) => <button className={section === id ? "active" : ""} onClick={() => setSection(id)} key={id}><Icon />{t(lang, ar, en)}</button>)}</nav><button className="logout" onClick={logout}><LogOut />{t(lang, "تسجيل الخروج", "Logout")}</button></aside>
    <section className="admin-main">
      <header className="admin-topbar"><strong>{t(lang, "لوحة الإدارة", "Admin Dashboard")}</strong><div><button onClick={toggle}><Languages /></button><UserRound /><span>{me.name}</span></div></header>
      <div className="admin-content">
        {section === "overview" && <Overview lang={lang} />}
        {section === "categories" && <Categories lang={lang} notify={notify} />}
        {section === "courses" && <Courses lang={lang} notify={notify} />}
        {section === "students" && <Students lang={lang} notify={notify} />}
        {section === "certificates" && <Certificates lang={lang} notify={notify} />}
        {section === "records" && <StudentRecords lang={lang} notify={notify} />}
        {section === "trainers" && <TrainerAccreditations lang={lang} notify={notify} />}
        {section === "centers" && <CentersAdmin lang={lang} notify={notify} />}
        {section === "content" && <ContentEditor lang={lang} notify={notify} />}
        {section === "appearance" && <AppearanceEditor lang={lang} notify={notify} />}
        {section === "settings" && <SettingsPanel lang={lang} notify={notify} mode="general" />}
        {section === "media" && <Media lang={lang} />}
        {section === "admins" && <Admins lang={lang} />}
        {section === "activity" && <ActivityLog lang={lang} />}
      </div>
    </section>
    {toast && <div className="toast"><CheckCircle2 />{toast}</div>}
  </main>;
}

function Head({ title, desc, action }: { title: string; desc: string; action?: ReactNode }) { return <div className="admin-head"><div><h1>{title}</h1><p>{desc}</p></div>{action}</div>; }
function Empty({ lang, error }: { lang: Lang; error?: string }) { return <p style={{ padding: "24px", textAlign: "center" }}>{error ? `⚠ ${error}` : t(lang, "لا توجد بيانات بعد", "No data yet")}</p>; }
function Status({ value }: { value: string }) { return <span className={`status ${value === "published" || value === "active" || value === "verified" ? "active" : "draft"}`}>{value}</span>; }

function Pager({ lang, pagination, page, setPage }: { lang: Lang; pagination?: List<unknown>["pagination"]; page: number; setPage: (v: number) => void }) {
  if (!pagination || pagination.pages <= 1) return null;
  return <div className="admin-pagination"><button disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronRight /></button><span>{t(lang, `صفحة ${page} من ${pagination.pages}`, `Page ${page} of ${pagination.pages}`)}</span><button disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}><ChevronLeft /></button></div>;
}

function Overview({ lang }: { lang: Lang }) {
  const { data, error } = useLoad<{ students: number; courses: number; certificates: number; recentActivity: Audit[] }>("/admin/dashboard");
  const metrics: [typeof Users, number | string, string][] = [[Users, data?.students ?? "—", t(lang, "الطلاب النشطون", "Active students")], [BookOpen, data?.courses ?? "—", t(lang, "الكورسات المنشورة", "Published courses")], [Award, data?.certificates ?? "—", t(lang, "الشهادات الموثقة", "Verified certificates")]];
  return <><Head title={t(lang, "نظرة عامة على الأكاديمية", "Academy Overview")} desc={t(lang, "أرقام حقيقية من قاعدة البيانات", "Live figures from the database")} /><div className="metric-grid">{metrics.map(([I, n, label]) => <article className="metric" key={label}><div><span>{label}</span><strong>{n}</strong></div><I /></article>)}</div><div className="dashboard-grid"><article className="activity-card"><h3>{t(lang, "آخر النشاطات", "Recent activity")}</h3>{data?.recentActivity.length ? data.recentActivity.map(a => <div className="activity-item" key={a._id}><CheckCircle2 /><span>{a.action} — {fmtDate(a.createdAt)}</span></div>) : <Empty lang={lang} error={error} />}</article></div></>;
}

function Categories({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const { data, error, reload } = useLoad<Category[]>("/admin/categories?includeInactive=1");
  async function create(form: FormData) {
    const ar = String(form.get("nameAr") || "").trim();
    const en = String(form.get("nameEn") || "").trim();
    await apiFetch("/admin/categories", { method: "POST", body: JSON.stringify({ name: { ar, en } }) });
    setOpen(false); notify(t(lang, "تمت إضافة التصنيف", "Category added")); reload();
  }
  async function archive(item: Category) {
    if (!confirm(t(lang, `تعطيل تصنيف ${item.name.ar}؟`, `Disable ${item.name.en}?`))) return;
    try { await apiFetch(`/admin/categories/${item._id}`, { method: "DELETE" }); notify(t(lang, "تم تعطيل التصنيف", "Category disabled")); reload(); } catch (e) { notify(errMsg(e)); }
  }
  return <><Head title={t(lang, "التصنيفات الرئيسية", "Course Categories")} desc={t(lang, "أنشئ التصنيفات أولاً ثم اربط كل دورة بتصنيف من القائمة", "Create categories first, then select one when adding a course")} action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus />{t(lang, "إضافة تصنيف", "Add Category")}</button>} /><div className="category-admin-grid">{data?.length ? data.map(item => <article className={`category-admin-card${item.active ? "" : " is-disabled"}`} key={item._id}><div className="category-icon"><FolderTree /></div><div><strong>{item.name[lang]}</strong><small>{item.name[lang === "ar" ? "en" : "ar"]}</small><span>{item.slug}</span></div><div className="category-card-actions"><Status value={item.active ? "active" : "disabled"} />{item.active && <button onClick={() => archive(item)}><Trash2 /></button>}</div></article>) : <Empty lang={lang} error={error} />}</div>{open && <FormModal title={t(lang, "إضافة تصنيف رئيسي", "Add Category")} lang={lang} close={() => setOpen(false)} submit={create}><div className="form-grid"><label>{t(lang, "اسم التصنيف بالعربية", "Arabic category name")}<input name="nameAr" required placeholder="مثال: البرمجة" /></label><label>English category name<input name="nameEn" required placeholder="Programming" /></label></div></FormModal>}</>;
}

function Courses({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [axes, setAxes] = useState<Bi[]>([{ ar: "", en: "" }]);
  const ed = editing;
  const categoryId = ed?.categoryId ? String(ed.categoryId) : "";
  function openCreate() { setEditing(null); setAxes([{ ar: "", en: "" }]); setOpen(true); }
  function openEdit(c: Course) { setEditing(c); setAxes(c.curriculum?.length ? c.curriculum.map(v => ({ ar: v.ar || "", en: v.en || "" })) : [{ ar: "", en: "" }]); setOpen(true); }
  function closeForm() { setOpen(false); setEditing(null); }
  const { data, error, reload } = useLoad<List<Course>>(`/admin/courses?limit=10&page=${page}&q=${encodeURIComponent(q)}`);
  const { data: categories } = useLoad<Category[]>("/admin/categories");
  useEffect(() => { setPage(1); }, [q]);

  function updateAxis(index: number, key: keyof Bi, value: string) { setAxes(current => current.map((axis, i) => i === index ? { ...axis, [key]: value } : axis)); }
  function splitLines(value: FormDataEntryValue | null) { return String(value || "").split(/\r?\n/).map(v => v.trim()).filter(Boolean); }

  async function create(form: FormData) {
    const title = { ar: String(form.get("titleAr") || "").trim(), en: String(form.get("titleEn") || "").trim() };
    const description = { ar: String(form.get("descriptionAr") || "").trim(), en: String(form.get("descriptionEn") || "").trim() };
    const details = { ar: String(form.get("detailsAr") || "").trim(), en: String(form.get("detailsEn") || "").trim() };
    const outcomeAr = splitLines(form.get("outcomesAr"));
    const outcomeEn = splitLines(form.get("outcomesEn"));
    const learningOutcomes = Array.from({ length: Math.max(outcomeAr.length, outcomeEn.length) }, (_, i) => ({ ar: outcomeAr[i] || "", en: outcomeEn[i] || "" })).filter(v => v.ar || v.en);
    const curriculum = axes.map(v => ({ ar: String(v.ar || "").trim(), en: String(v.en || "").trim() })).filter(v => v.ar || v.en);
    const slugBase = title.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "course";
    const payload = { code: String(form.get("code") || ""), slug: ed ? ed.slug : `${slugBase}-${Date.now().toString().slice(-4)}`, title, summary: description, description, details, categoryId: String(form.get("categoryId") || ""), duration: String(form.get("duration") || ""), instructor: { name: String(form.get("instructor") || "") }, status: String(form.get("status") || "published"), deliveryMode: String(form.get("deliveryMode") || "offline"), programType: String(form.get("programType") || "training"), curriculum, learningOutcomes };
    const body = new FormData();
    body.append("payload", JSON.stringify(payload));
    const courseImage = form.get("courseImage");
    const certificateSample = form.get("certificateSample");
    if (courseImage instanceof File && courseImage.size) body.append("courseImage", courseImage);
    if (certificateSample instanceof File && certificateSample.size) body.append("certificateSample", certificateSample);
    if (ed) await apiFetch(`/admin/courses/${ed._id}`, { method: "PATCH", body });
    else await apiFetch("/admin/courses", { method: "POST", body });
    closeForm(); setAxes([{ ar: "", en: "" }]); notify(ed ? t(lang, "تم حفظ التعديلات", "Course updated") : t(lang, "تمت إضافة الدورة", "Course added")); reload();
  }

  async function removeCourse(c: Course) { if (!confirm(t(lang, `حذف الدورة ${c.code} نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`, `Permanently delete ${c.code}? This cannot be undone.`))) return; try { await apiFetch(`/admin/courses/${c._id}`, { method: "DELETE" }); notify(t(lang, "تم حذف الدورة نهائياً", "Course permanently deleted")); reload(); } catch (e) { notify(errMsg(e)); } }
  async function publish(c: Course) { try { await apiFetch(`/admin/courses/${c._id}`, { method: "PATCH", body: JSON.stringify({ status: c.status === "published" ? "draft" : "published" }) }); reload(); } catch (e) { notify(errMsg(e)); } }

  return <><Head title={t(lang, "إدارة الكورسات", "Course Management")} desc={t(lang, "الصورة، التصنيف، المحاور ونموذج الشهادة تُدار من نفس الدورة", "Manage image, category, curriculum and certificate sample per course")} action={<button className="btn btn-primary" onClick={openCreate}><Plus />{t(lang, "إنشاء دورة", "Create Course")}</button>} /><div className="table-card"><div className="table-toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, "بحث بالعنوان أو الرمز...", "Search title or code...")} /></div>{data?.items.length ? <table><thead><tr><th>{t(lang, "الرمز", "Code")}</th><th>{t(lang, "الدورة", "Course")}</th><th>{t(lang, "التصنيف", "Category")}</th><th>{t(lang, "المدرب", "Instructor")}</th><th>{t(lang, "الحالة", "Status")}</th><th /></tr></thead><tbody>{data.items.map(c => <tr key={c._id}><td>{c.code}</td><td><strong>{c.title?.[lang]}</strong><br/><small>{c.programType === "diploma" ? t(lang, "دبلوم أكاديمي", "Academic diploma") : t(lang, "كورس تدريبي", "Training course")}</small></td><td>{biValue(c.category, lang)}</td><td>{c.instructor?.name || "—"}</td><td><button className="link-btn" onClick={() => publish(c)} title={c.status === "published" ? t(lang, "اضغط للإخفاء (مسودة)", "Click to unpublish") : t(lang, "اضغط للنشر", "Click to publish")}><span className={`status ${c.status === "published" ? "active" : "draft"}`}>{c.status === "published" ? t(lang, "منشورة ✓", "Published ✓") : t(lang, "مسودة — اضغط للنشر", "Draft — click to publish")}</span></button></td><td><div className="row-actions"><button onClick={() => openEdit(c)} title={t(lang, "تعديل", "Edit")}><Edit3 /></button><button onClick={() => removeCourse(c)} title={t(lang, "حذف نهائي", "Delete permanently")}><Trash2 /></button></div></td></tr>)}</tbody></table> : <Empty lang={lang} error={error} />}<Pager lang={lang} pagination={data?.pagination} page={page} setPage={setPage} /></div>

    {open && <FormModal wide title={ed ? t(lang, `تعديل الدورة ${ed.code}`, `Edit ${ed.code}`) : t(lang, "إضافة دورة جديدة", "Create Course")} lang={lang} close={closeForm} submit={create}>
      <div className="admin-form-section"><div className="admin-form-section-title"><BookOpen /><div><strong>{t(lang, "المعلومات الأساسية", "Basic information")}</strong><small>{t(lang, "بيانات الدورة التي ستظهر للزائر", "Public course information")}</small></div></div><div className="form-grid"><label>{t(lang, "عنوان الدورة بالعربية", "Arabic title")}<input name="titleAr" required defaultValue={ed?.title?.ar} /></label><label>English title<input name="titleEn" required defaultValue={ed?.title?.en} /></label><label>{t(lang, "رمز الدورة", "Course code")}<input name="code" placeholder="IARD-101" required defaultValue={ed?.code} /></label><label>{t(lang, "التصنيف الرئيسي", "Main category")}<select name="categoryId" required defaultValue={categoryId}><option value="" disabled>{t(lang, "اختر التصنيف", "Select category")}</option>{categories?.map(category => <option value={category._id} key={category._id}>{category.name[lang]}</option>)}</select></label><label>{t(lang, "المدة", "Duration")}<input name="duration" defaultValue={ed?.duration} placeholder={t(lang, "مثال: 24 ساعة", "e.g. 24 hours")} /></label><label>{t(lang, "المدرب", "Instructor")}<input name="instructor" defaultValue={ed?.instructor?.name} /></label><label>{t(lang, "نوع البرنامج", "Program type")}<select name="programType" defaultValue={ed?.programType || "training"}><option value="training">{t(lang, "كورس تدريبي", "Training course")}</option><option value="diploma">{t(lang, "دبلوم أكاديمي", "Academic diploma")}</option></select></label><label>{t(lang, "طريقة الحضور", "Delivery mode")}<select name="deliveryMode" defaultValue={ed?.deliveryMode || "offline"}><option value="offline">{t(lang, "حضوري (أوفلاين)", "In-person (offline)")}</option><option value="online">{t(lang, "أونلاين", "Online")}</option><option value="hybrid">{t(lang, "أونلاين وحضوري", "Online & in-person")}</option></select></label><label>{t(lang, "الحالة", "Status")}<select name="status" defaultValue={ed?.status === "draft" ? "draft" : "published"}><option value="published">published</option><option value="draft">draft</option></select></label></div></div>

      <div className="admin-form-section"><div className="admin-form-section-title"><ImageIcon /><div><strong>{t(lang, "صور الدورة", "Course media")}</strong><small>{t(lang, "صورة الكورس ونموذج الشهادة", "Course cover and certificate sample")}</small></div></div><div className="asset-upload-grid"><label className="asset-upload"><ImageIcon /><strong>{t(lang, "صورة الكورس", "Course image")}</strong><small>JPG, PNG, WebP</small><input name="courseImage" type="file" accept="image/jpeg,image/png,image/webp" required={!ed} />{ed?.imageUrl && <small>{t(lang, "اتركه فارغاً للإبقاء على الصورة الحالية", "Leave empty to keep the current image")}</small>}</label><label className="asset-upload"><Award /><strong>{t(lang, "نموذج الشهادة", "Certificate sample")}</strong><small>PNG only</small><input name="certificateSample" type="file" accept="image/png" required={!ed} />{ed?.certificateSampleUrl && <small>{t(lang, "اتركه فارغاً للإبقاء على النموذج الحالي", "Leave empty to keep the current sample")}</small>}</label></div></div>

      <div className="admin-form-section"><div className="admin-form-section-title"><Globe2 /><div><strong>{t(lang, "المحتوى", "Content")}</strong><small>{t(lang, "الوصف والتفاصيل ومخرجات التعلم", "Description, details and outcomes")}</small></div></div><div className="form-grid"><label>{t(lang, "الوصف العربي", "Arabic description")}<textarea name="descriptionAr" required defaultValue={ed?.description?.ar} /></label><label>English description<textarea name="descriptionEn" required defaultValue={ed?.description?.en} /></label><label>{t(lang, "تفاصيل إضافية بالعربية", "Arabic details")}<textarea name="detailsAr" defaultValue={ed?.details?.ar} /></label><label>English details<textarea name="detailsEn" defaultValue={ed?.details?.en} /></label><label>{t(lang, "ماذا سيتعلم؟ بالعربية — كل نقطة بسطر", "Arabic learning outcomes — one per line")}<textarea name="outcomesAr" defaultValue={ed?.learningOutcomes?.map(v => v.ar).filter(Boolean).join("\n")} /></label><label>English outcomes — one per line<textarea name="outcomesEn" defaultValue={ed?.learningOutcomes?.map(v => v.en).filter(Boolean).join("\n")} /></label></div></div>

      <div className="admin-form-section"><div className="admin-form-section-title"><FolderTree /><div><strong>{t(lang, "محاور الدورة", "Course curriculum")}</strong><small>{t(lang, "هذه المحاور ستظهر فعلياً ضمن تبويب المحاور في صفحة الدورة", "These items appear in the Curriculum tab")}</small></div></div><div className="axis-list">{axes.map((axis, index) => <div className="axis-row" key={index}><span className="axis-number">{index + 1}</span><input value={axis.ar || ""} onChange={e => updateAxis(index, "ar", e.target.value)} placeholder={t(lang, "المحور بالعربية", "Arabic module")} /><input value={axis.en || ""} onChange={e => updateAxis(index, "en", e.target.value)} placeholder="English module" />{axes.length > 1 && <button type="button" onClick={() => setAxes(v => v.filter((_, i) => i !== index))}><X /></button>}</div>)}</div><button className="btn btn-outline add-axis" type="button" onClick={() => setAxes(v => [...v, { ar: "", en: "" }])}><Plus />{t(lang, "إضافة محور", "Add module")}</button></div>
    </FormModal>}
  </>;
}

function Students({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const [q, setQ] = useState(""); const [page, setPage] = useState(1); const [open, setOpen] = useState(false);
  const { data, error, reload } = useLoad<List<Student>>(`/admin/students?limit=10&page=${page}&q=${encodeURIComponent(q)}`);
  useEffect(() => { setPage(1); }, [q]);
  async function create(form: FormData) { const s = (k: string) => String(form.get(k) || ""); await apiFetch("/admin/students", { method: "POST", body: JSON.stringify({ studentId: s("studentId"), fullName: { ar: s("nameAr"), en: s("nameEn") }, email: s("email") || undefined, phone: s("phone"), city: { ar: s("cityAr"), en: s("cityEn") }, country: { ar: s("countryAr"), en: s("countryEn") }, status: "active", publicProfile: true }) }); setOpen(false); notify(t(lang, "تمت إضافة الطالب", "Student added")); reload(); }
  async function archive(st: Student) { if (!confirm(t(lang, `أرشفة الطالب ${st.studentId}؟`, `Archive ${st.studentId}?`))) return; try { await apiFetch(`/admin/students/${st._id}`, { method: "DELETE" }); reload(); } catch (e) { notify(errMsg(e)); } }
  return <><Head title={t(lang, "إدارة الطلاب", "Students Management")} desc={t(lang, "ملفات الطلاب", "Student profiles")} action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus />{t(lang, "إضافة طالب", "Add Student")}</button>} /><div className="table-card"><div className="table-toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, "ابحث بالاسم أو الرقم...", "Search name or ID...")} /></div>{data?.items.length ? <table><thead><tr><th>{t(lang, "الطالب", "Student")}</th><th>ID</th><th>Email</th><th>{t(lang, "المدينة", "City")}</th><th>{t(lang, "الحالة", "Status")}</th><th /></tr></thead><tbody>{data.items.map(st => <tr key={st._id}><td><a className="link-btn" href={`/student/${st.studentId}`} target="_blank" rel="noreferrer">{st.fullName?.[lang]}</a></td><td>{st.studentId}</td><td>{st.email || "—"}</td><td>{st.city?.[lang] || "—"}</td><td><Status value={st.status} /></td><td>{st.status !== "archived" && <button onClick={() => archive(st)}><Trash2 /></button>}</td></tr>)}</tbody></table> : <Empty lang={lang} error={error} />}<Pager lang={lang} pagination={data?.pagination} page={page} setPage={setPage} /></div>{open && <FormModal title={t(lang, "إضافة طالب", "Add Student")} lang={lang} close={() => setOpen(false)} submit={create}><div className="form-grid"><label>{t(lang, "رقم الطالب", "Student ID")}<input name="studentId" placeholder="STU-0001" required /></label><label>Email<input name="email" type="email" /></label><label>{t(lang, "الاسم بالعربية", "Arabic name")}<input name="nameAr" required /></label><label>English name<input name="nameEn" required /></label><label>{t(lang, "المدينة بالعربية", "City (AR)")}<input name="cityAr" /></label><label>City (EN)<input name="cityEn" /></label><label>{t(lang, "الدولة بالعربية", "Country (AR)")}<input name="countryAr" /></label><label>Country (EN)<input name="countryEn" /></label><label>{t(lang, "الهاتف", "Phone")}<input name="phone" /></label></div></FormModal>}</>;
}

function Certificates({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const [q, setQ] = useState(""); const [page, setPage] = useState(1); const [open, setOpen] = useState(false);
  const { data, error, reload } = useLoad<List<Cert>>(`/admin/certificates?limit=10&page=${page}&q=${encodeURIComponent(q)}`);
  const { data: courses } = useLoad<List<Course>>("/admin/courses?limit=50");
  useEffect(() => { setPage(1); }, [q]);
  async function create(form: FormData) { await apiFetch("/admin/certificates", { method: "POST", body: form }); setOpen(false); notify(t(lang, "تم رفع الشهادة وربطها بالدورة", "Certificate uploaded and linked to course")); reload(); }
  async function revoke(c: Cert) { if (!confirm(t(lang, `إلغاء الشهادة ${c.certificateNumber}؟`, `Revoke ${c.certificateNumber}?`))) return; try { await apiFetch(`/admin/certificates/${c._id}`, { method: "DELETE" }); reload(); } catch (e) { notify(errMsg(e)); } }
  return <><Head title={t(lang, "إدارة الشهادات", "Certificates Management")} desc={t(lang, "كل شهادة مرتبطة بطالب موجود وبكورس محدد", "Each certificate is linked to an existing student and a selected course")} action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Upload />{t(lang, "رفع شهادة", "Upload Certificate")}</button>} /><div className="table-card"><div className="table-toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, "بحث برقم الشهادة...", "Search certificate number...")} /></div>{data?.items.length ? <table><thead><tr><th>{t(lang, "رقم الشهادة", "Certificate ID")}</th><th>{t(lang, "الدورة", "Course")}</th><th>{t(lang, "الإصدار", "Issued")}</th><th>{t(lang, "الحالة", "Status")}</th><th /></tr></thead><tbody>{data.items.map(c => <tr key={c._id}><td><a className="link-btn" href={`/certificate/${c.certificateNumber}`} target="_blank" rel="noreferrer">{c.certificateNumber}</a></td><td>{c.courseTitle?.[lang]}</td><td>{fmtDate(c.issueDate)}</td><td><Status value={c.status} /></td><td>{c.status === "verified" && <button onClick={() => revoke(c)}><Trash2 /></button>}</td></tr>)}</tbody></table> : <Empty lang={lang} error={error} />}<Pager lang={lang} pagination={data?.pagination} page={page} setPage={setPage} /></div>
    {open && <FormModal title={t(lang, "رفع شهادة", "Upload Certificate")} lang={lang} close={() => setOpen(false)} submit={create}><label className="dropzone"><Upload /><strong>{t(lang, "اختر صورة الشهادة", "Choose certificate file")}</strong><small>JPG, PNG, WebP, PDF — Max 15MB</small><input name="certificateFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label><div className="form-grid"><label>{t(lang, "رقم الشهادة", "Certificate ID")}<input name="certificateNumber" placeholder="IARD-2026-001" required /></label><label>{t(lang, "رقم الطالب المسجل", "Existing student ID")}<input name="studentId" placeholder="STU-0001" required /></label><label className="form-span-2">{t(lang, "الدورة", "Course")}<select name="courseId" defaultValue=""><option value="">{t(lang, "إدخال اسم الدورة يدوياً", "Enter course title manually")}</option>{courses?.items.filter(c => c.status === "published").map(c => <option value={c._id} key={c._id}>{c.code} — {c.title?.[lang]}</option>)}</select></label><label>{t(lang,"عنوان الدورة يدوياً","Manual title (AR)")}<input name="courseTitleAr"/></label><label>Manual title (EN)<input name="courseTitleEn"/></label><label>{t(lang, "تاريخ الإصدار", "Issue date")}<input name="issueDate" type="date" required /></label></div><p className="form-hint">{t(lang, "اختر دورة منشورة أو اكتب عنوانها يدوياً. إذا لم يكن الطالب مسجلاً، أضفه أولاً.", "Choose a published course or enter its title manually. Register the student first if needed.")}</p></FormModal>}
  </>;
}

function SettingsPanel({ lang, notify, mode }: { lang: Lang; notify: (v: string) => void; mode: "general" | "content" }) {
  const { data, error } = useLoad<SiteSettings>("/admin/settings");
  async function save(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) || ""); const body: SiteSettings = mode === "content" ? { tagline: { ar: s("taglineAr"), en: s("taglineEn") }, about: { ar: s("aboutAr"), en: s("aboutEn") } } : { academyName: { ar: s("nameAr"), en: s("nameEn") }, contact: { email: s("email"), phone: s("phone"), whatsapp: s("whatsapp"), address: { ar: s("addressAr"), en: s("addressEn") } }, social: { facebook: s("facebook"), instagram: s("instagram"), linkedin: s("linkedin") } }; try { await apiFetch("/admin/settings", { method: "PUT", body: JSON.stringify(body) }); notify(t(lang, "تم الحفظ", "Saved")); } catch (err) { notify(errMsg(err)); } }
  if (!data) return <Empty lang={lang} error={error} />;
  return <form onSubmit={save}><Head title={mode === "content" ? t(lang, "إدارة محتوى الموقع", "Website Content") : t(lang, "إعدادات المنصة", "Platform Settings")} desc={t(lang, "البيانات محفوظة في قاعدة البيانات", "Stored in the database")} action={<button className="btn btn-primary"><Save />{t(lang, "حفظ التغييرات", "Save Changes")}</button>} />{mode === "content" ? <div className="settings-card"><div className="form-grid"><label>{t(lang, "الشعار بالعربية", "Tagline (AR)")}<input name="taglineAr" defaultValue={data.tagline?.ar} /></label><label>Tagline (EN)<input name="taglineEn" defaultValue={data.tagline?.en} /></label><label>{t(lang, "نبذة بالعربية", "About (AR)")}<textarea name="aboutAr" defaultValue={data.about?.ar} /></label><label>About (EN)<textarea name="aboutEn" defaultValue={data.about?.en} /></label></div></div> : <><div className="settings-card"><h3>{t(lang, "هوية الأكاديمية", "Academy Identity")}</h3><div className="form-grid"><label>{t(lang, "الاسم بالعربية", "Name (AR)")}<input name="nameAr" defaultValue={data.academyName?.ar} /></label><label>Name (EN)<input name="nameEn" defaultValue={data.academyName?.en} /></label></div></div><div className="settings-card"><h3>{t(lang, "معلومات التواصل", "Contact Information")}</h3><div className="form-grid"><label>Email<input name="email" defaultValue={data.contact?.email} /></label><label>{t(lang, "الهاتف", "Phone")}<input name="phone" defaultValue={data.contact?.phone} /></label><label>WhatsApp<input name="whatsapp" defaultValue={data.contact?.whatsapp} /></label><span /><label>{t(lang, "العنوان بالعربية", "Address (AR)")}<textarea name="addressAr" defaultValue={data.contact?.address?.ar} /></label><label>Address (EN)<textarea name="addressEn" defaultValue={data.contact?.address?.en} /></label><label>Facebook<input name="facebook" defaultValue={data.social?.facebook} /></label><label>Instagram<input name="instagram" defaultValue={data.social?.instagram} /></label><label>LinkedIn<input name="linkedin" defaultValue={data.social?.linkedin} /></label></div></div></>}</form>;
}

// ---------------------------------------------------------------------------
// Students & certificates: a student number plus a certificate image is all that is required.
type RecordFile = { originalFileUrl?: string; optimizedImageUrl?: string; mimeType?: string };
type RecordItem = { _id: string; certificateNumber: string; issueDate?: string; createdAt: string; optimizedImageUrl?: string; originalFileUrl?: string; mimeType?: string; transcript?: RecordFile | null; courseTitle?: Bi; student?: { studentId: string; fullName?: Bi } | null };

function StudentRecords({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const [q, setQ] = useState(""); const [page, setPage] = useState(1); const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(""); const [transcriptPreview, setTranscriptPreview] = useState("");
  const [viewer, setViewer] = useState<{ src: string; caption: string } | null>(null);
  const { data: publishedCourses } = useLoad<List<Course>>("/admin/courses?status=published&limit=50");
  const { data, error, reload } = useLoad<List<RecordItem>>(`/admin/student-records?limit=12&page=${page}&q=${encodeURIComponent(q)}`);
  useEffect(() => { setPage(1); }, [q]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => { if (transcriptPreview) URL.revokeObjectURL(transcriptPreview); }, [transcriptPreview]);
  const imageOf = (r: RecordItem) => apiAsset(r.optimizedImageUrl || (r.mimeType?.startsWith("image/") ? r.originalFileUrl : ""));
  const transcriptImageOf = (r: RecordItem) => apiAsset(r.transcript?.optimizedImageUrl || (r.transcript?.mimeType?.startsWith("image/") ? r.transcript?.originalFileUrl : ""));

  async function create(form: FormData) {
    const r = await apiFetch<RecordItem>("/admin/student-records", { method: "POST", body: form });
    setOpen(false); setPreview(""); setTranscriptPreview("");
    notify(t(lang, `تمت الإضافة — رقم الشهادة ${r.certificateNumber}`, `Added — certificate ${r.certificateNumber}`)); reload();
  }
  async function remove(r: RecordItem) {
    if (!confirm(t(lang, `حذف شهادة ${r.certificateNumber} للطالب ${r.student?.studentId || ""} نهائياً؟`, `Permanently delete certificate ${r.certificateNumber}?`))) return;
    try { await apiFetch(`/admin/student-records/${r._id}`, { method: "DELETE" }); notify(t(lang, "تم الحذف", "Deleted")); reload(); } catch (e) { notify(errMsg(e)); }
  }

  return <><Head title={t(lang, "الطلاب والشهادات", "Students & Certificates")} desc={t(lang, "أضف رقم الطالب وصورة شهادته، فيظهر له عند البحث برقمه في صفحة الشهادات", "Add a student number and certificate image; it appears when the student searches by number")} action={<button className="btn btn-primary" onClick={() => setOpen(true)}><Plus />{t(lang, "إضافة طالب", "Add Student")}</button>} />
    <div className="table-card"><div className="table-toolbar"><input value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, "ابحث برقم الطالب أو رقم الشهادة أو الاسم...", "Search student number, certificate number or name...")} /><strong style={{ alignSelf: "center", color: "var(--muted)", fontSize: 13 }}>{data ? t(lang, `${data.pagination.total} سجل`, `${data.pagination.total} records`) : ""}</strong></div>
      {data?.items.length ? <table><thead><tr><th>{t(lang, "الشهادة", "Certificate")}</th><th>{t(lang, "كشف العلامات", "Transcript")}</th><th>{t(lang, "رقم الطالب", "Student number")}</th><th>{t(lang, "الاسم", "Name")}</th><th>{t(lang, "رقم الشهادة", "Certificate number")}</th><th>{t(lang, "التاريخ", "Date")}</th><th /></tr></thead><tbody>{data.items.map(r => { const img = imageOf(r); const transcriptImg = transcriptImageOf(r); return <tr key={r._id}>
        <td>{img ? <button className="record-thumb-btn" onClick={() => setViewer({ src: img, caption: `${r.student?.studentId || ""} · ${r.certificateNumber}` })} title={t(lang, "عرض", "View")}><img className="record-thumb" src={img} alt="" loading="lazy" /></button> : <a href={apiAsset(r.originalFileUrl)} target="_blank" rel="noreferrer">PDF</a>}</td>
        <td>{transcriptImg
          ? <button className="record-thumb-btn" onClick={() => setViewer({ src: transcriptImg, caption: `${t(lang, "كشف العلامات", "Transcript")} · ${r.certificateNumber}` })} title={t(lang, "عرض كشف العلامات", "View transcript")}><img className="record-thumb" src={transcriptImg} alt="" loading="lazy" /></button>
          : r.transcript?.originalFileUrl ? <a href={apiAsset(r.transcript.originalFileUrl)} target="_blank" rel="noreferrer">PDF</a>
          : <span style={{ color: "var(--muted)" }}>—</span>}</td>
        <td><span className="record-number">{r.student?.studentId || "—"}</span></td>
        <td>{r.student?.fullName?.[lang] || r.student?.fullName?.[lang === "ar" ? "en" : "ar"] || "—"}</td>
        <td><span className="record-number">{r.certificateNumber}</span></td>
        <td>{fmtDate(r.issueDate || r.createdAt)}</td>
        <td><div className="row-actions">{r.student && <a href={`/verify?type=student&q=${encodeURIComponent(r.student.studentId)}`} target="_blank" rel="noreferrer" title={t(lang, "كما يراها الطالب", "Preview as student")}><ExternalLink /></a>}<button onClick={() => remove(r)} title={t(lang, "حذف", "Delete")}><Trash2 /></button></div></td>
      </tr>; })}</tbody></table> : <Empty lang={lang} error={error} />}
      <Pager lang={lang} pagination={data?.pagination} page={page} setPage={setPage} />
    </div>
    {open && <FormModal title={t(lang, "إضافة طالب", "Add Student")} lang={lang} close={() => { setOpen(false); setPreview(""); setTranscriptPreview(""); }} submit={create}>
      <div className="admin-form-section">
        <div className="form-grid"><label className="form-span-2">{t(lang, "رقم الطالب *", "Student number *")}<input name="studentId" required placeholder="STU-0001" dir="ltr" autoFocus /></label></div>
        <label className={`image-drop${preview ? " has-image" : ""}`} style={{ marginTop: 16 }}>
          {preview ? <img src={preview} alt="" /> : <><Upload /><strong>{t(lang, "ارفع صورة الشهادة *", "Upload certificate image *")}</strong><small>JPG, PNG, WebP — {t(lang, "حتى 15MB، تُضغط تلقائياً", "up to 15MB, optimized automatically")}</small></>}
          <input type="file" name="certificateFile" accept="image/jpeg,image/png,image/webp" required onChange={e => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : ""); }} />
        </label>
        <label className={`image-drop${transcriptPreview ? " has-image" : ""}`} style={{ marginTop: 12 }}>
          {transcriptPreview ? <img src={transcriptPreview} alt="" /> : <><Upload /><strong>{t(lang, "ارفع كشف العلامات (اختياري)", "Upload grade transcript (optional)")}</strong><small>JPG, PNG, WebP — {t(lang, "يظهر للطالب بجانب شهادته", "shown next to the certificate")}</small></>}
          <input type="file" name="transcriptFile" accept="image/jpeg,image/png,image/webp" onChange={e => { const f = e.target.files?.[0]; setTranscriptPreview(f ? URL.createObjectURL(f) : ""); }} />
        </label>
      </div>
      <div className="admin-form-section">
        <div className="admin-form-section-title"><Award /><div><strong>{t(lang, "معلومات إضافية (اختياري)", "Optional details")}</strong><small>{t(lang, "إذا تركت رقم الشهادة فارغاً يُولَّد رقم فريد تلقائياً", "Leave the certificate number empty to generate a unique one")}</small></div></div>
        <div className="form-grid">
          <label>{t(lang, "رقم الشهادة", "Certificate number")}<input name="certificateNumber" placeholder={t(lang, "تلقائي", "Automatic")} dir="ltr" /></label>
          <label>{t(lang, "تاريخ الإصدار", "Issue date")}<input name="issueDate" type="date" /></label>
          <label>{t(lang, "اسم الطالب بالعربية", "Student name (AR)")}<input name="nameAr" /></label>
          <label>Student name (EN)<input name="nameEn" dir="ltr" /></label>
          <label className="form-span-2">{t(lang, "اختيار دورة منشورة (اختياري)", "Choose a published course (optional)")}<select name="courseId"><option value="">{t(lang, "إدخال عنوان الدورة يدوياً", "Enter course title manually")}</option>{publishedCourses?.items.map(c => <option key={c._id} value={c._id}>{biValue(c.title,lang)}</option>)}</select></label><label>{t(lang, "اسم الدورة بالعربية — يدوي", "Manual course title (AR)")}<input name="courseTitleAr" /></label>
          <label>Course title (EN)<input name="courseTitleEn" dir="ltr" /></label>
        </div>
      </div>
    </FormModal>}
    {viewer && <ImageLightbox src={viewer.src} alt={viewer.caption} caption={viewer.caption} closeLabel={t(lang, "إغلاق", "Close")} onClose={() => setViewer(null)} />}
  </>;
}

// ---------------------------------------------------------------------------
// Accredited centers
type AdminCenter = { _id: string; slug: string; name: Bi; city?: Bi; country?: Bi; address?: Bi; summary?: Bi; description?: Bi; services?: Bi[]; phone?: string; whatsapp?: string; email?: string; website?: string; mapUrl?: string; accreditedSince?: string; logoUrl?: string; coverUrl?: string; active: boolean; sortOrder?: number };

type TrainerItem = { _id: string; accreditationNumber: string; trainerName: Bi; trainingTitle: Bi; issueDate: string; expiryDate: string; imageUrl: string; active: boolean };

function TrainerAccreditations({ lang, notify }: { lang: Lang; notify: (v:string)=>void }) {
  const [q,setQ] = useState(""); const [page,setPage] = useState(1);
  const [open,setOpen] = useState(false); const [editing,setEditing] = useState<TrainerItem|null>(null);
  const {data,error,reload} = useLoad<List<TrainerItem>>(`/admin/trainer-accreditations?page=${page}&q=${encodeURIComponent(q)}`);
  async function save(form: FormData) {
    const body = new FormData();
    for(const key of ["accreditationNumber","trainerNameAr","trainerNameEn","trainingTitleAr","trainingTitleEn","issueDate","expiryDate"]) body.set(key,String(form.get(key)||"").trim());
    body.set("active",String(form.get("active")==="on"));
    const image=form.get("certificateFile"); if(image instanceof File && image.size) body.set("certificateFile",image);
    await apiFetch(editing ? `/admin/trainer-accreditations/${editing._id}` : "/admin/trainer-accreditations",{method:editing?"PATCH":"POST",body});
    setOpen(false); reload(); notify(t(lang,"تم حفظ الاعتماد","Accreditation saved"));
  }
  async function revoke(item:TrainerItem) {
    if(!confirm(t(lang,"إخفاء هذا الاعتماد وإلغاء التحقق منه؟","Revoke this accreditation?")))return;
    try{await apiFetch(`/admin/trainer-accreditations/${item._id}`,{method:"DELETE"});reload();notify(t(lang,"تم تعطيل الاعتماد","Accreditation revoked"));}catch(e){notify(errMsg(e));}
  }
  const status=(item:TrainerItem)=>!item.active?t(lang,"معطل","Disabled"):item.expiryDate.slice(0,10)<new Date().toISOString().slice(0,10)?t(lang,"منتهي","Expired"):item.issueDate.slice(0,10)>new Date().toISOString().slice(0,10)?t(lang,"لم يبدأ","Pending"):t(lang,"ساري","Valid");
  return <><Head title={t(lang,"اعتمادات المدربين","Trainer accreditations")} desc={t(lang,"إدارة صور وأرقام الاعتماد والتحقق المستقل من صلاحيتها","Manage accreditation images, numbers and independent verification")} action={<button className="btn btn-primary" onClick={()=>{setEditing(null);setOpen(true)}}><Plus/>{t(lang,"إضافة اعتماد","Add accreditation")}</button>}/>
    <div className="table-card"><div className="table-toolbar"><input value={q} onChange={e=>{setQ(e.target.value);setPage(1)}} placeholder={t(lang,"بحث برقم الاعتماد أو اسم المدرب","Search number or trainer")}/></div>{data?.items.length?<table><thead><tr><th>{t(lang,"رقم الاعتماد","Number")}</th><th>{t(lang,"اسم المدرب","Trainer")}</th><th>{t(lang,"عنوان التدريب","Training title")}</th><th>{t(lang,"المنح","Issued")}</th><th>{t(lang,"الانتهاء","Expires")}</th><th>{t(lang,"الحالة","Status")}</th><th/></tr></thead><tbody>{data.items.map(item=><tr key={item._id}><td><a className="link-btn" href={apiAsset(item.imageUrl)} target="_blank" rel="noreferrer">{item.accreditationNumber}</a></td><td>{biValue(item.trainerName,lang)}</td><td>{biValue(item.trainingTitle,lang)}</td><td>{fmtDate(item.issueDate)}</td><td>{fmtDate(item.expiryDate)}</td><td>{status(item)}</td><td><div className="row-actions"><a href={`/verify?type=trainer&q=${encodeURIComponent(item.accreditationNumber)}`} target="_blank" rel="noreferrer" title={t(lang,"معاينة","Preview")}><ExternalLink/></a><button onClick={()=>{setEditing(item);setOpen(true)}} title={t(lang,"تعديل","Edit")}><Edit3/></button>{item.active&&<button onClick={()=>revoke(item)} title={t(lang,"تعطيل","Revoke")}><Trash2/></button>}</div></td></tr>)}</tbody></table>:<Empty lang={lang} error={error}/>}<Pager lang={lang} pagination={data?.pagination} page={page} setPage={setPage}/></div>
    {open&&<FormModal title={editing?t(lang,"تعديل اعتماد","Edit accreditation"):t(lang,"إضافة اعتماد مدرب","Add trainer accreditation")} lang={lang} close={()=>setOpen(false)} submit={save}>
      <div className="form-grid"><label>{t(lang,"رقم الاعتماد","Accreditation number")}<input name="accreditationNumber" required defaultValue={editing?.accreditationNumber}/></label><label>{t(lang,"اسم المدرب بالعربية","Trainer (AR)")}<input name="trainerNameAr" required defaultValue={editing?.trainerName.ar}/></label><label>Trainer (EN)<input name="trainerNameEn" defaultValue={editing?.trainerName.en}/></label><label>{t(lang,"عنوان التدريب بالعربية","Training title (AR)")}<input name="trainingTitleAr" required defaultValue={editing?.trainingTitle.ar}/></label><label>Training title (EN)<input name="trainingTitleEn" defaultValue={editing?.trainingTitle.en}/></label><label>{t(lang,"تاريخ منح الاعتماد","Issue date")}<input name="issueDate" type="date" required defaultValue={editing?.issueDate.slice(0,10)}/></label><label>{t(lang,"تاريخ انتهاء الاعتماد","Expiry date")}<input name="expiryDate" type="date" required defaultValue={editing?.expiryDate.slice(0,10)}/></label><label className="admin-check"><input name="active" type="checkbox" defaultChecked={editing?.active??true}/>{t(lang,"ظاهر للتحقق","Visible for verification")}</label></div>
      <label className="asset-upload"><Upload/><strong>{t(lang,"صورة الاعتماد","Accreditation image")}</strong><input name="certificateFile" type="file" accept="image/jpeg,image/png,image/webp" required={!editing}/>{editing&&<img src={apiAsset(editing.imageUrl)} alt="" style={{maxWidth:"100%",maxHeight:160,objectFit:"contain"}}/>}</label>
    </FormModal>}
  </>;
}

function CentersAdmin({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const { data, error, reload } = useLoad<AdminCenter[]>("/admin/centers");
  const [open, setOpen] = useState(false);
  const [ed, setEd] = useState<AdminCenter | null>(null);
  const lines = (v: FormDataEntryValue | null) => String(v || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);

  async function save(form: FormData) {
    const s = (k: string) => String(form.get(k) || "").trim();
    const bi = (k: string) => ({ ar: s(`${k}Ar`), en: s(`${k}En`) });
    const servicesAr = lines(form.get("servicesAr")), servicesEn = lines(form.get("servicesEn"));
    const services = Array.from({ length: Math.max(servicesAr.length, servicesEn.length) }, (_, i) => ({ ar: servicesAr[i] || "", en: servicesEn[i] || "" }));
    const payload = { name: bi("name"), city: bi("city"), country: bi("country"), address: bi("address"), summary: bi("summary"), description: bi("description"), services, phone: s("phone"), whatsapp: s("whatsapp"), email: s("email"), website: s("website"), mapUrl: s("mapUrl"), accreditedSince: s("accreditedSince"), sortOrder: Number(s("sortOrder")) || 0, active: form.get("active") === "on" };
    const body = new FormData();
    body.append("payload", JSON.stringify(payload));
    for (const field of ["logo", "cover"]) { const file = form.get(field); if (file instanceof File && file.size) body.append(field, file); }
    if (ed) await apiFetch(`/admin/centers/${ed._id}`, { method: "PATCH", body });
    else await apiFetch("/admin/centers", { method: "POST", body });
    setOpen(false); setEd(null); notify(ed ? t(lang, "تم حفظ التعديلات", "Center updated") : t(lang, "تمت إضافة المركز", "Center added")); reload();
  }
  async function remove(c: AdminCenter) {
    if (!confirm(t(lang, `حذف مركز ${c.name.ar} نهائياً؟`, `Permanently delete ${c.name.en}?`))) return;
    try { await apiFetch(`/admin/centers/${c._id}`, { method: "DELETE" }); notify(t(lang, "تم حذف المركز", "Center deleted")); reload(); } catch (e) { notify(errMsg(e)); }
  }
  const openForm = (c: AdminCenter | null) => { setEd(c); setOpen(true); };

  return <><Head title={t(lang, "المراكز المعتمدة", "Accredited Centers")} desc={t(lang, "تظهر في الصفحة الرئيسية وصفحة مراكزنا المعتمدة، ولكل مركز صفحة تفاصيل", "Shown on the home page and the centers page, each with its own detail page")} action={<button className="btn btn-primary" onClick={() => openForm(null)}><Plus />{t(lang, "إضافة مركز", "Add Center")}</button>} />
    {data?.length ? <div className="center-admin-grid">{data.map(c => <article className={`center-admin-card${c.active ? "" : " is-disabled"}`} key={c._id}>
      <div className="center-admin-cover" style={{ backgroundImage: `url(${apiAsset(c.coverUrl) || "/images/academy-syria-learning.webp"})` }}><div className="center-logo">{c.logoUrl ? <img src={apiAsset(c.logoUrl)} alt="" /> : <Building2 />}</div></div>
      <div className="center-admin-body"><strong>{c.name[lang]}</strong><small>{[c.city?.[lang], c.country?.[lang]].filter(Boolean).join("، ") || "—"}</small><Status value={c.active ? "active" : "hidden"} /></div>
      <div className="center-admin-actions"><button onClick={() => openForm(c)}><Edit3 />{t(lang, "تعديل", "Edit")}</button><button onClick={() => remove(c)} title={t(lang, "حذف", "Delete")}><Trash2 /></button></div>
    </article>)}</div> : <div className="table-card"><Empty lang={lang} error={error} /></div>}

    {open && <FormModal wide title={ed ? t(lang, `تعديل ${ed.name.ar}`, `Edit ${ed.name.en}`) : t(lang, "إضافة مركز معتمد", "Add Accredited Center")} lang={lang} close={() => { setOpen(false); setEd(null); }} submit={save}>
      <div className="admin-form-section"><div className="admin-form-section-title"><Building2 /><div><strong>{t(lang, "بيانات المركز", "Center details")}</strong><small>{t(lang, "الاسم والموقع والنبذة", "Name, location and summary")}</small></div></div><div className="form-grid">
        <label>{t(lang, "اسم المركز بالعربية *", "Arabic name *")}<input name="nameAr" required defaultValue={ed?.name.ar} /></label><label>English name *<input name="nameEn" required dir="ltr" defaultValue={ed?.name.en} /></label>
        <label>{t(lang, "المدينة بالعربية", "City (AR)")}<input name="cityAr" defaultValue={ed?.city?.ar} /></label><label>City (EN)<input name="cityEn" dir="ltr" defaultValue={ed?.city?.en} /></label>
        <label>{t(lang, "الدولة بالعربية", "Country (AR)")}<input name="countryAr" defaultValue={ed?.country?.ar} /></label><label>Country (EN)<input name="countryEn" dir="ltr" defaultValue={ed?.country?.en} /></label>
        <label>{t(lang, "العنوان التفصيلي بالعربية", "Address (AR)")}<input name="addressAr" defaultValue={ed?.address?.ar} /></label><label>Address (EN)<input name="addressEn" dir="ltr" defaultValue={ed?.address?.en} /></label>
        <label>{t(lang, "نبذة قصيرة بالعربية (تظهر على البطاقة)", "Short summary (AR)")}<textarea name="summaryAr" defaultValue={ed?.summary?.ar} /></label><label>Short summary (EN)<textarea name="summaryEn" dir="ltr" defaultValue={ed?.summary?.en} /></label>
        <label>{t(lang, "وصف كامل بالعربية", "Full description (AR)")}<textarea name="descriptionAr" defaultValue={ed?.description?.ar} /></label><label>Full description (EN)<textarea name="descriptionEn" dir="ltr" defaultValue={ed?.description?.en} /></label>
        <label>{t(lang, "البرامج والخدمات بالعربية — كل خدمة بسطر", "Services (AR) — one per line")}<textarea name="servicesAr" defaultValue={ed?.services?.map(s => s.ar).filter(Boolean).join("\n")} /></label><label>Services (EN) — one per line<textarea name="servicesEn" dir="ltr" defaultValue={ed?.services?.map(s => s.en).filter(Boolean).join("\n")} /></label>
      </div></div>
      <div className="admin-form-section"><div className="admin-form-section-title"><ImageIcon /><div><strong>{t(lang, "الصور", "Images")}</strong><small>{t(lang, "الشعار وصورة الغلاف، تُضغط تلقائياً", "Logo and cover, optimized automatically")}</small></div></div><div className="asset-upload-grid">
        <label className="asset-upload"><Building2 /><strong>{t(lang, "شعار المركز", "Center logo")}</strong><small>{ed?.logoUrl ? t(lang, "اتركه فارغاً للإبقاء على الحالي", "Leave empty to keep current") : "JPG, PNG, WebP"}</small><input name="logo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
        <label className="asset-upload"><ImageIcon /><strong>{t(lang, "صورة الغلاف", "Cover image")}</strong><small>{ed?.coverUrl ? t(lang, "اتركه فارغاً للإبقاء على الحالي", "Leave empty to keep current") : "JPG, PNG, WebP"}</small><input name="cover" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      </div></div>
      <div className="admin-form-section"><div className="admin-form-section-title"><Globe2 /><div><strong>{t(lang, "التواصل والعرض", "Contact & display")}</strong><small>{t(lang, "تظهر في صفحة تفاصيل المركز", "Shown on the center page")}</small></div></div><div className="form-grid">
        <label>{t(lang, "الهاتف", "Phone")}<input name="phone" dir="ltr" defaultValue={ed?.phone} /></label><label>WhatsApp<input name="whatsapp" dir="ltr" placeholder="9639xxxxxxxx" defaultValue={ed?.whatsapp} /></label>
        <label>Email<input name="email" type="email" dir="ltr" defaultValue={ed?.email} /></label><label>{t(lang, "الموقع الإلكتروني", "Website")}<input name="website" dir="ltr" defaultValue={ed?.website} /></label>
        <label>{t(lang, "رابط الخريطة (Google Maps)", "Map link (Google Maps)")}<input name="mapUrl" dir="ltr" defaultValue={ed?.mapUrl} /></label><label>{t(lang, "معتمد منذ (سنة)", "Accredited since (year)")}<input name="accreditedSince" defaultValue={ed?.accreditedSince} /></label>
        <label>{t(lang, "ترتيب الظهور (الأصغر أولاً)", "Display order (lower first)")}<input name="sortOrder" type="number" defaultValue={ed?.sortOrder ?? 0} /></label>
        <label className="admin-check"><input name="active" type="checkbox" defaultChecked={ed ? ed.active : true} />{t(lang, "ظاهر على الموقع", "Visible on website")}</label>
      </div></div>
    </FormModal>}
  </>;
}

// ---------------------------------------------------------------------------
// Website texts: every public text, grouped by page. Empty = the original copy (shown as placeholder).
type TextMap = Record<string, Bi & {hidden?:boolean}>;

function ContentEditor({ lang, notify }: { lang: Lang; notify: (v: string) => void }) {
  const { data, error } = useLoad<{ texts?: { k: string; ar?: string; en?: string;hidden?:boolean }[] }>("/admin/settings");
  const [draft, setDraft] = useState<TextMap>({});
  const [saved, setSaved] = useState<TextMap>({});
  const [group, setGroup] = useState<ContentGroup>("home");
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!data) return;
    const map = Object.fromEntries((data.texts || []).map(x => [x.k, { ar: x.ar || "", en: x.en || "",hidden:!!x.hidden }]));
    setDraft(map); setSaved(map);
  }, [data]);

  const allKeys = Object.keys(CONTENT) as ContentKey[];
  const search = q.trim().toLowerCase();
  const keys = allKeys.filter(k => {
    const e = CONTENT[k];
    return search ? `${e.l} ${e.ar} ${e.en} ${draft[k]?.ar || ""} ${draft[k]?.en || ""}`.toLowerCase().includes(search) : e.g === group;
  });
  const dirty = allKeys.filter(k => (draft[k]?.ar || "") !== (saved[k]?.ar || "") || (draft[k]?.en || "") !== (saved[k]?.en || "") || !!draft[k]?.hidden !== !!saved[k]?.hidden);
  const set = (k: ContentKey, l: Lang, v: string) => setDraft(d => ({ ...d, [k]: { ...d[k], [l]: v } }));

  async function save() {
    setSaving(true);
    try {
      const texts = Object.fromEntries(dirty.map(k => [k, { ar: draft[k]?.ar || "", en: draft[k]?.en || "",hidden:!!draft[k]?.hidden }]));
      const r = await apiFetch<{ texts: TextMap }>("/admin/texts", { method: "PUT", body: JSON.stringify({ texts }) });
      setSaved(r.texts); setDraft(r.texts);
      try { localStorage.removeItem("iard-site-texts"); localStorage.removeItem("iard-site-content-v2"); } catch {}
      notify(t(lang, "تم نشر النصوص على الموقع", "Texts published"));
    } catch (e) { notify(errMsg(e)); } finally { setSaving(false); }
  }

  if (!data) return <Empty lang={lang} error={error} />;
  return <><Head title={t(lang, "نصوص الموقع", "Website Texts")} desc={t(lang, "عدّل أي نص يظهر في الموقع بالعربي والإنكليزي. الخانة الفارغة تعيد النص الأصلي، ويمكن إخفاء النصوص الاختيارية.", "Edit any text on the site. An empty field restores the original; optional text can also be hidden.")} />
    <div className="content-editor-bar">
      <div className="content-tabs">{CONTENT_GROUPS.map(([id, ar, en]) => <button type="button" key={id} className={!search && group === id ? "active" : ""} onClick={() => { setGroup(id); setQ(""); }}>{t(lang, ar, en)}</button>)}</div>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder={t(lang, "ابحث عن أي نص في الموقع...", "Search any text...")} />
    </div>
    <div className="content-list">{keys.length ? keys.map(k => {
      const e: { l: string; ar: string; en: string; long?: boolean } = CONTENT[k];
      const custom = !!(draft[k]?.ar || draft[k]?.en || draft[k]?.hidden);
      const field = (l: Lang) => {
        const props = { dir: l === "ar" ? "rtl" : "ltr", value: draft[k]?.[l] || "", placeholder: e[l], onChange: (ev: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, l, ev.target.value) };
        return e.long ? <textarea {...props} /> : <input {...props} />;
      };
      return <div className={`content-row${custom ? " is-custom" : ""}`} key={k}>
        <div className="content-row-head"><div><strong>{e.l}</strong> <code>{k}</code></div>{custom && <button type="button" onClick={() => setDraft(d => ({ ...d, [k]: { ar: "", en: "",hidden:false } }))}><RotateCcw />{t(lang, "إرجاع للأصلي", "Reset")}</button>}</div>
        <div className="content-row-fields"><label>{t(lang, "عربي", "Arabic")}{field("ar")}</label><label>English{field("en")}</label></div>{(k.startsWith("home.")||k.startsWith("about.")||k==="footer.address")&&<label className="admin-check content-hide"><input type="checkbox" checked={!!draft[k]?.hidden} onChange={ev=>setDraft(d=>({...d,[k]:{...d[k],hidden:ev.target.checked}}))}/>{t(lang,"إخفاء النص من الموقع","Hide this text")}</label>}
      </div>;
    }) : <Empty lang={lang} />}</div>
    <div className="content-save-bar"><span>{dirty.length ? t(lang, `${dirty.length} تعديل غير منشور`, `${dirty.length} unpublished changes`) : t(lang, "كل التعديلات منشورة", "Everything is published")}</span><button type="button" className="btn btn-primary" disabled={!dirty.length || saving} onClick={save}><Save />{saving ? t(lang, "جاري النشر...", "Publishing...") : t(lang, "حفظ ونشر", "Save & publish")}</button></div>
  </>;
}

type AppearanceData={images:Record<string,string>;icons:Record<string,string>;hiddenSections:string[]};
const appearanceImages:[string,string,string,string][]=[
  ["brand.logo","شعار الهيدر والفوتر","Header and footer logo","/brand/iard-symbol.png"],
  ["home.hero","صورة الواجهة الرئيسية","Home hero image","/images/academy-syria-hero.webp"],
  ["home.hero.mobile","صورة الواجهة للجوال","Mobile hero image","/images/academy-syria-hero-mobile.webp"],
  ["home.journey","صورة رحلة التعلم","Learning journey image","/images/academy-syria-learning.webp"],
  ["home.verify","صورة قسم التحقق","Verification banner","/images/academy-syria-hero.webp"],
  ["home.location","صورة قسم التواجد","Location section image","/brand/iard-logo.png"],
  ["about.story","صورة صفحة من نحن","About page image","/images/academy-syria-learning.webp"],
];
const appearanceSections:[string,string,string][]=[
  ["home.stats","الرئيسية — الإحصائيات","Home — statistics"],
  ["home.programs","الرئيسية — البرامج","Home — programs"],
  ["home.journey","الرئيسية — رحلة التعلم","Home — learning journey"],
  ["home.centers","الرئيسية — المراكز","Home — centers"],
  ["home.location","الرئيسية — التواجد المحلي / حلب","Home — location / Aleppo"],
  ["home.verify","الرئيسية — قسم التحقق","Home — verification"],
  ["about.story","من نحن — القصة","About — story"],
  ["about.mission","من نحن — الرسالة والرؤية","About — mission & vision"],
  ["about.stats","من نحن — الإحصائيات","About — statistics"],
  ["about.values","من نحن — القيم","About — values"],
  ["about.why","من نحن — لماذا نحن","About — why us"],
  ["about.cta","من نحن — الدعوة للتواصل","About — contact CTA"],
];
const appearanceIcons:[string,string,string][]=[
  ["home.stats.1","الإحصائية الأولى","Statistic 1"],["home.stats.2","الإحصائية الثانية","Statistic 2"],["home.stats.3","الإحصائية الثالثة","Statistic 3"],["home.stats.4","الإحصائية الرابعة","Statistic 4"],
  ["about.values.1","القيمة الأولى","Value 1"],["about.values.2","القيمة الثانية","Value 2"],["about.values.3","القيمة الثالثة","Value 3"],["about.values.4","القيمة الرابعة","Value 4"],
];
const iconChoices:[string,string,string][]=[
  ["","الأيقونة الأصلية","Original"],["book","كتاب","Book"],["users","طلاب","Users"],["building","مبنى","Building"],["award","شهادة","Award"],["shield","درع","Shield"],["lightbulb","فكرة","Lightbulb"],["globe","عالم","Globe"],["target","هدف","Target"],["heart","دعم","Support"],["check","صح","Check"],["none","بدون أيقونة","No icon"]
];
function AppearanceEditor({lang,notify}:{lang:Lang;notify:(v:string)=>void}){
  const {data,error}=useLoad<AppearanceData>("/admin/site-appearance");
  const [images,setImages]=useState<Record<string,string>>({});
  const [icons,setIcons]=useState<Record<string,string>>({});
  const [hidden,setHidden]=useState<string[]>([]);
  const [busy,setBusy]=useState("");
  useEffect(()=>{if(data){setImages(data.images||{});setIcons(data.icons||{});setHidden(data.hiddenSections||[])}},[data]);
  function clearCache(){try{localStorage.removeItem("iard-site-content-v2")}catch{}}
  async function save(){
    setBusy("save");
    try{const r=await apiFetch<AppearanceData>("/admin/site-appearance",{method:"PUT",body:JSON.stringify({icons:Object.fromEntries(Object.entries(icons).filter(([,v])=>v)),hiddenSections:hidden})});setIcons(r.icons);setHidden(r.hiddenSections);clearCache();notify(t(lang,"تم نشر التعديلات","Appearance published"));}catch(e){notify(errMsg(e))}finally{setBusy("")}
  }
  async function upload(key:string,file:File){
    const body=new FormData();body.set("certificateFile",file);setBusy(key);
    try{const r=await apiFetch<AppearanceData>(`/admin/site-appearance/images/${key}`,{method:"POST",body});setImages(r.images);clearCache();notify(t(lang,"تم نشر الصورة","Image published"));}catch(e){notify(errMsg(e))}finally{setBusy("")}
  }
  async function reset(key:string){
    setBusy(key);
    try{const r=await apiFetch<AppearanceData>(`/admin/site-appearance/images/${key}`,{method:"DELETE"});setImages(r.images);clearCache();notify(t(lang,"تمت استعادة الصورة الأصلية","Original image restored"));}catch(e){notify(errMsg(e))}finally{setBusy("")}
  }
  if(!data)return <Empty lang={lang} error={error}/>;
  return <><Head title={t(lang,"صور وأيقونات الموقع","Website appearance")} desc={t(lang,"تحكم بمظهر الصفحات وأخفِ الأقسام غير المطلوبة بدون حذف المحتوى","Manage page visuals and hide sections without deleting content")} action={<button className="btn btn-primary" disabled={!!busy} onClick={save}><Save/>{t(lang,"حفظ ونشر الأيقونات والأقسام","Publish icons & sections")}</button>}/>
    <div className="settings-card"><h3>{t(lang,"صور الموقع","Website images")}</h3><div className="appearance-grid">{appearanceImages.map(([key,ar,en,fallback])=><article className="appearance-tile" key={key}><img src={apiAsset(images[key])||fallback} alt={t(lang,ar,en)}/><strong>{t(lang,ar,en)}</strong><label className="btn btn-outline appearance-upload"><Upload/>{t(lang,"رفع صورة جديدة","Upload image")}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(key,f);e.target.value=""}}/></label>{images[key]&&<button className="btn btn-outline" disabled={!!busy} onClick={()=>reset(key)}><RotateCcw/>{t(lang,"استعادة الأصلية","Restore original")}</button>}</article>)}</div></div>
    <div className="settings-card"><h3>{t(lang,"الأيقونات","Icons")}</h3><div className="form-grid">{appearanceIcons.map(([key,ar,en])=><label key={key}>{t(lang,ar,en)}<select value={icons[key]||""} onChange={e=>setIcons(prev=>({...prev,[key]:e.target.value}))}>{iconChoices.map(([v,a,b])=><option key={v} value={v}>{t(lang,a,b)}</option>)}</select></label>)}</div></div>
    <div className="settings-card"><h3>{t(lang,"الأقسام الظاهرة","Visible sections")}</h3><div className="form-grid">{appearanceSections.map(([key,ar,en])=><label className="admin-check" key={key}><input type="checkbox" checked={!hidden.includes(key)} onChange={e=>setHidden(old=>e.target.checked?old.filter(k=>k!==key):[...old,key])}/>{t(lang,ar,en)}</label>)}</div></div>
  </>;
}

function Media({ lang }: { lang: Lang }) { return <><Head title={t(lang, "مكتبة الوسائط", "Media Library")} desc={t(lang, "صور الكورسات ونماذج الشهادات ترفع من صفحة الكورس، وصور شهادات الطلاب من قسم الشهادات", "Course images and samples are uploaded with courses; issued certificate files are uploaded from Certificates")} /><Empty lang={lang} /></>; }
function Admins({ lang }: { lang: Lang }) { const { data, error } = useLoad<AdminUser[]>("/admin/administrators"); return <><Head title={t(lang, "المدراء والصلاحيات", "Administrators & Roles")} desc={t(lang, "حسابات لوحة الإدارة", "Dashboard accounts")} /><div className="table-card">{data?.length ? <table><thead><tr><th>{t(lang, "الاسم", "Name")}</th><th>Email</th><th>{t(lang, "الدور", "Role")}</th><th>{t(lang, "آخر دخول", "Last login")}</th><th>Status</th></tr></thead><tbody>{data.map(a => <tr key={a._id}><td>{a.name}</td><td>{a.email}</td><td>{a.role}</td><td>{fmtDate(a.lastLoginAt)}</td><td><Status value={a.active ? "active" : "disabled"} /></td></tr>)}</tbody></table> : <Empty lang={lang} error={error} />}</div></>; }
function ActivityLog({ lang }: { lang: Lang }) { const { data, error } = useLoad<List<Audit>>("/admin/activity?limit=50"); return <><Head title={t(lang, "سجل النشاط", "Activity Log")} desc={t(lang, "جميع تغييرات لوحة الإدارة", "All administrative changes")} /><div className="table-card">{data?.items.length ? <table><thead><tr><th>{t(lang, "العملية", "Action")}</th><th>{t(lang, "العنصر", "Entity")}</th><th>IP</th><th>{t(lang, "التاريخ", "Date")}</th></tr></thead><tbody>{data.items.map(a => <tr key={a._id}><td>{a.action}</td><td>{a.entity} {a.entityId?.slice(-6)}</td><td>{a.ip || "—"}</td><td>{new Date(a.createdAt).toLocaleString("en-GB")}</td></tr>)}</tbody></table> : <Empty lang={lang} error={error} />}</div></>; }

function FormModal({ title, lang, close, submit, children, wide = false }: { title: string; lang: Lang; close: () => void; submit: (form: FormData) => Promise<void>; children: ReactNode; wide?: boolean }) {
  const [saving, setSaving] = useState(false); const [error, setError] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) { e.preventDefault(); setSaving(true); setError(""); try { await submit(new FormData(e.currentTarget)); } catch (err) { setError(errMsg(err)); } finally { setSaving(false); } }
  return <div className="modal-backdrop"><form className={`modal admin-modal${wide ? " admin-modal-wide" : ""}`} onSubmit={send}><div className="modal-head"><div><span className="modal-kicker">I.A.R.D ADMIN</span><h2>{title}</h2></div><button type="button" onClick={close}><X /></button></div>{children}{error && <div className="form-error">⚠ {error}</div>}<div className="modal-actions"><button type="button" className="btn btn-outline" onClick={close}>{t(lang, "إلغاء", "Cancel")}</button><button className="btn btn-primary" disabled={saving}><Save />{saving ? t(lang, "جاري الحفظ...", "Saving...") : t(lang, "حفظ", "Save")}</button></div></form></div>;
}
