import express from "express";
import mongoose from "mongoose";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import crypto from "node:crypto";
import { uploadCenterAssets, uploadCertificate, uploadCourseAssets, uploadStudentRecord } from "../middleware/upload.js";
import { coursePayload, saveCourseAssets } from "../course-assets.js";
import { removeUpload, saveImages } from "../media.js";
import { AuditLog, Category, Center, Certificate, Course, SiteSetting, Student, TrainerAccreditation, User } from "../models/index.js";
import { asyncRoute, normalizeCode, pagination, recordAudit, saveCertificateFile } from "../utils.js";

const router = express.Router();
router.use(requireAuth);

router.get("/dashboard", asyncRoute(async (_req, res) => {
  const [students, courses, certificates, recentActivity] = await Promise.all([
    Student.countDocuments({ status: "active" }),
    Course.countDocuments({ status: "published" }),
    Certificate.countDocuments({ status: "verified" }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  res.json({ students, courses, certificates, recentActivity });
}));

const list = (Model, defaultLimit = 20) => asyncRoute(async (req, res) => {
  const { page, limit, skip } = pagination(req.query, defaultLimit);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const q = String(req.query.q);
    filter.$or = [
      { code: { $regex: q, $options: "i" } },
      { studentId: { $regex: q, $options: "i" } },
      { certificateNumber: { $regex: q, $options: "i" } },
      { "title.ar": { $regex: q, $options: "i" } },
      { "title.en": { $regex: q, $options: "i" } },
      { "fullName.ar": { $regex: q, $options: "i" } },
      { "fullName.en": { $regex: q, $options: "i" } },
    ];
  }
  const [items, total] = await Promise.all([
    Model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Model.countDocuments(filter),
  ]);
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

function categorySlug(value = "") {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `category-${Date.now()}`;
}

async function resolveCategory(categoryId) {
  if (!categoryId || !mongoose.isValidObjectId(categoryId)) return null;
  return Category.findOne({ _id: categoryId, active: true }).lean();
}

router.get("/categories", asyncRoute(async (req, res) => {
  const filter = req.query.includeInactive === "1" ? {} : { active: true };
  if (req.query.q) {
    const q = String(req.query.q);
    filter.$or = [{ "name.ar": { $regex: q, $options: "i" } }, { "name.en": { $regex: q, $options: "i" } }];
  }
  const items = await Category.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
  res.json(items);
}));

router.post("/categories", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  const ar = String(req.body?.name?.ar || "").trim();
  const en = String(req.body?.name?.en || "").trim();
  if (!ar || !en) return res.status(400).json({ message: "Arabic and English category names are required" });
  const item = await Category.create({ name: { ar, en }, slug: categorySlug(req.body.slug || en), sortOrder: Number(req.body.sortOrder || 0) });
  await recordAudit(req, "category.create", "Category", item.id);
  res.status(201).json(item);
}));

router.patch("/categories/:id", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  const patch = {};
  if (req.body.name) {
    const ar = String(req.body.name.ar || "").trim();
    const en = String(req.body.name.en || "").trim();
    if (!ar || !en) return res.status(400).json({ message: "Arabic and English category names are required" });
    patch.name = { ar, en };
  }
  if (req.body.slug) patch.slug = categorySlug(req.body.slug);
  if (req.body.sortOrder !== undefined) patch.sortOrder = Number(req.body.sortOrder || 0);
  if (req.body.active !== undefined) patch.active = Boolean(req.body.active);
  const item = await Category.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ message: "Category not found" });
  if (patch.name) await Course.updateMany({ categoryId: item._id }, { $set: { category: patch.name } });
  await recordAudit(req, "category.update", "Category", item.id);
  res.json(item);
}));

router.delete("/categories/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  const item = await Category.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!item) return res.status(404).json({ message: "Category not found" });
  await recordAudit(req, "category.archive", "Category", item.id);
  res.json(item);
}));

router.get("/courses", list(Course));
router.post("/courses", allowRoles("super_admin", "admin", "editor"), uploadCourseAssets, asyncRoute(async (req, res) => {
  const data = coursePayload(req);
  if (!data.code || !data.slug || !data.title?.ar || !data.title?.en) return res.status(400).json({ message: "Bilingual title, code and slug required" });
  const category = await resolveCategory(data.categoryId);
  if (!category) return res.status(400).json({ message: "Please select a valid category" });
  data.categoryId = category._id;
  data.category = category.name;
  const uploads = await saveCourseAssets(req.files);
  let item;
  try {
    item = await Course.create({ ...data, ...uploads.fields, code: normalizeCode(data.code) });
  } catch (error) {
    await uploads.cleanup();
    throw error;
  }
  await recordAudit(req, "course.create", "Course", item.id);
  res.status(201).json(item);
}));

router.patch("/courses/:id", allowRoles("super_admin", "admin", "editor"), uploadCourseAssets, asyncRoute(async (req, res) => {
  const data = coursePayload(req);
  if (data.categoryId !== undefined) {
    const category = await resolveCategory(data.categoryId);
    if (!category) return res.status(400).json({ message: "Please select a valid category" });
    data.categoryId = category._id;
    data.category = category.name;
  }
  const uploads = await saveCourseAssets(req.files);
  let item;
  try {
    item = await Course.findByIdAndUpdate(req.params.id, { $set: { ...data, ...uploads.fields } }, { new: true, runValidators: true });
  } catch (error) {
    await uploads.cleanup();
    throw error;
  }
  if (!item) {
    await uploads.cleanup();
    return res.status(404).json({ message: "Course not found" });
  }
  await recordAudit(req, "course.update", "Course", item.id);
  res.json(item);
}));

router.delete("/courses/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  const item = await Course.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Course not found" });
  // Keep issued certificates valid, but remove the dangling relation to the deleted course.
  // courseTitle is already copied into every certificate when it is issued.
  await Certificate.updateMany({ course: item._id }, { $unset: { course: 1 } });
  await recordAudit(req, "course.delete", "Course", item.id, { code: item.code, permanent: true });
  res.json({ deleted: true, id: item.id });
}));

router.get("/students", list(Student));
router.post("/students", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  if (!req.body.studentId || !req.body.fullName?.ar || !req.body.fullName?.en) return res.status(400).json({ message: "Student ID and bilingual name required" });
  const item = await Student.create({ ...req.body, studentId: normalizeCode(req.body.studentId) });
  await recordAudit(req, "student.create", "Student", item.id);
  res.status(201).json(item);
}));
router.patch("/students/:id", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  delete req.body._id;
  const item = await Student.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!item) return res.status(404).json({ message: "Student not found" });
  await recordAudit(req, "student.update", "Student", item.id);
  res.json(item);
}));
router.delete("/students/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  const item = await Student.findByIdAndUpdate(req.params.id, { status: "archived", publicProfile: false }, { new: true });
  if (!item) return res.status(404).json({ message: "Student not found" });
  res.json(item);
}));

router.get("/certificates", list(Certificate));
router.post("/certificates", allowRoles("super_admin", "admin", "editor"), uploadCertificate, asyncRoute(async (req, res) => {
  if (!req.body.certificateNumber) return res.status(400).json({ message: "Certificate number is required" });
  if (!req.body.studentId) return res.status(400).json({ message: "Student ID is required" });
  if (!req.body.courseId && !String(req.body.courseTitleAr || req.body.courseTitleEn || "").trim()) return res.status(400).json({ message: "Select a course or enter its title" });
  if (!req.body.issueDate) return res.status(400).json({ message: "Issue date is required" });
  if (!req.file) return res.status(400).json({ message: "Certificate file is required" });

  const student = await Student.findOne({ studentId: normalizeCode(req.body.studentId) });
  if (!student) return res.status(404).json({ message: `Student ${normalizeCode(req.body.studentId)} was not found. Add the student first.` });
  const course = await optionalPublishedCourse(req.body.courseId);
  const title = { ar: String(req.body.courseTitleAr || course?.title?.ar || "").trim(), en: String(req.body.courseTitleEn || course?.title?.en || "").trim() };

  const item = await Certificate.create({
    certificateNumber: normalizeCode(req.body.certificateNumber),
    student: student._id,
    ...(course ? { course: course._id } : {}),
    courseTitle: title,
    issueDate: req.body.issueDate,
    grade: { ar: req.body.gradeAr || "", en: req.body.gradeEn || "" },
    status: req.body.status || "verified",
    ...await saveCertificateFile(req.file),
  });
  await recordAudit(req, "certificate.create", "Certificate", item.id, { courseId: course ? String(course._id) : null, studentId: student.studentId });
  res.status(201).json(item);
}));
router.patch("/certificates/:id", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  delete req.body._id;
  const item = await Certificate.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  item ? res.json(item) : res.status(404).json({ message: "Certificate not found" });
}));
router.delete("/certificates/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  const item = await Certificate.findByIdAndUpdate(req.params.id, { status: "revoked" }, { new: true });
  item ? res.json(item) : res.status(404).json({ message: "Certificate not found" });
}));

async function optionalPublishedCourse(id) {
  if (!id) return null;
  if (!mongoose.isValidObjectId(id)) throw invalid("Selected course is invalid");
  const item = await Course.findOne({ _id: id, status: "published" }).lean();
  if (!item) throw invalid("Selected published course was not found");
  return item;
}

// ---- Trainer accreditations ----------------------------------------------
const TRAINER_ROLES = allowRoles("super_admin", "admin", "editor");
function trainerData(body) {
  const accreditationNumber = normalizeCode(body.accreditationNumber);
  const trainerName = { ar: String(body.trainerNameAr || "").trim(), en: String(body.trainerNameEn || "").trim() };
  const trainingTitle = { ar: String(body.trainingTitleAr || "").trim(), en: String(body.trainingTitleEn || "").trim() };
  const date = value => {
    const raw = String(value || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw invalid("A valid date is required");
    const result = new Date(raw + "T00:00:00Z");
    if (Number.isNaN(+result) || result.toISOString().slice(0,10) !== raw) throw invalid("Invalid date");
    return result;
  };
  if (!accreditationNumber || accreditationNumber.length > 60 || !trainerName.ar || !trainingTitle.ar) throw invalid("Number, trainer name and training title are required");
  const issueDate = date(body.issueDate), expiryDate = date(body.expiryDate);
  if (expiryDate < issueDate) throw invalid("Expiry date must not precede issue date");
  return { accreditationNumber, trainerName, trainingTitle, issueDate, expiryDate, active: String(body.active) !== "false" };
}
async function trainerImage(req) {
  if (!req.file || !req.file.mimetype.startsWith("image/")) throw invalid("Accreditation image is required");
  return saveImages({ certificateFile: [req.file] }, "trainer-accreditations", [["certificateFile", "imageUrl", 2400, 2400]]);
}
router.get("/trainer-accreditations", asyncRoute(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.q) {
    const q = String(req.query.q).trim().slice(0,80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ accreditationNumber: { $regex: q, $options: "i" } }, { "trainerName.ar": { $regex: q, $options: "i" } }, { "trainerName.en": { $regex: q, $options: "i" } }];
  }
  const [items,total] = await Promise.all([TrainerAccreditation.find(filter).sort({createdAt:-1}).skip(skip).limit(limit).lean(),TrainerAccreditation.countDocuments(filter)]);
  res.json({items,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.post("/trainer-accreditations", TRAINER_ROLES, uploadCertificate, asyncRoute(async (req,res) => {
  const data = trainerData(req.body);
  const image = await trainerImage(req);
  let item;
  try { item = await TrainerAccreditation.create({...data,...image.fields}); } catch(error) { await image.cleanup(); throw error; }
  await recordAudit(req,"trainer-accreditation.create","TrainerAccreditation",item.id);
  res.status(201).json(item);
}));
router.patch("/trainer-accreditations/:id", TRAINER_ROLES, uploadCertificate, asyncRoute(async (req,res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({message:"Accreditation not found"});
  const before = await TrainerAccreditation.findById(req.params.id);
  if (!before) return res.status(404).json({message:"Accreditation not found"});
  const data = trainerData(req.body);
  const image = req.file ? await trainerImage(req) : null;
  let item;
  try { item = await TrainerAccreditation.findByIdAndUpdate(before.id,{$set:{...data,...image?.fields}},{new:true,runValidators:true}); } catch(error) { await image?.cleanup(); throw error; }
  if (image && before.imageUrl !== item.imageUrl) await removeUpload(before.imageUrl);
  await recordAudit(req,"trainer-accreditation.update","TrainerAccreditation",item.id);
  res.json(item);
}));
router.delete("/trainer-accreditations/:id", allowRoles("super_admin","admin"), asyncRoute(async (req,res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({message:"Accreditation not found"});
  const item = await TrainerAccreditation.findByIdAndUpdate(req.params.id,{$set:{active:false}},{new:true});
  if (!item) return res.status(404).json({message:"Accreditation not found"});
  await recordAudit(req,"trainer-accreditation.revoke","TrainerAccreditation",item.id);
  res.json(item);
}));

// ---- Website texts -------------------------------------------------------
const TEXT_KEY = /^[a-z0-9_.-]{1,80}$/i;
router.put("/texts", allowRoles("super_admin", "admin", "editor"), asyncRoute(async (req, res) => {
  const incoming = req.body?.texts;
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return res.status(400).json({ message: "Invalid texts" });
  const setting = await SiteSetting.findOne({ key: "platform" }) || new SiteSetting({ key: "platform" });
  const map = new Map((setting.texts || []).map(t => [t.k, { ar: t.ar || "", en: t.en || "", hidden: !!t.hidden }]));
  for (const [k, v] of Object.entries(incoming)) {
    if (!TEXT_KEY.test(k) || !v || typeof v !== "object") continue;
    const ar = String(v.ar ?? "").slice(0, 5000), en = String(v.en ?? "").slice(0, 5000);
    const hidden = v.hidden === true;
    ar.trim() || en.trim() || hidden ? map.set(k, { ar, en, hidden }) : map.delete(k); // empty = back to the default copy
  }
  setting.texts = [...map].map(([k, v]) => ({ k, ...v }));
  await setting.save();
  await recordAudit(req, "texts.update", "SiteSetting", setting.id, { keys: Object.keys(incoming).length });
  res.json({ texts: Object.fromEntries(map) });
}));

// ---- Website appearance ---------------------------------------------------
const SITE_IMAGE_KEYS = new Set(["brand.logo","home.hero","home.hero.mobile","home.journey","home.verify","home.location","about.story"]);
const SITE_ICON_KEYS = new Set(["home.stats.1","home.stats.2","home.stats.3","home.stats.4","about.values.1","about.values.2","about.values.3","about.values.4"]);
const SITE_ICON_NAMES = new Set(["book","users","building","award","shield","lightbulb","globe","target","heart","check","none"]);
const SITE_SECTION_KEYS = new Set(["home.stats","home.programs","home.journey","home.centers","home.location","home.verify","about.story","about.mission","about.stats","about.values","about.why","about.cta"]);
function publicAppearance(a) {
  return {images:Object.fromEntries((a?.images||[]).map(x=>[x.k,x.url])),icons:Object.fromEntries((a?.icons||[]).map(x=>[x.k,x.value])),hiddenSections:a?.hiddenSections||[]};
}
router.get("/site-appearance",asyncRoute(async(_req,res)=>{
  const s=await SiteSetting.findOne({key:"platform"}).lean();
  res.json(publicAppearance(s?.appearance));
}));
router.put("/site-appearance",allowRoles("super_admin","admin","editor"),asyncRoute(async(req,res)=>{
  const icons=req.body.icons, hiddenSections=req.body.hiddenSections;
  if (!icons || typeof icons!=="object" || Array.isArray(icons) || !Array.isArray(hiddenSections)) throw invalid("Invalid appearance settings");
  const values=Object.entries(icons);
  if(values.some(([k,v])=>!SITE_ICON_KEYS.has(k)||!SITE_ICON_NAMES.has(v))||hiddenSections.some(k=>!SITE_SECTION_KEYS.has(k))) throw invalid("Unsupported appearance setting");
  const item=await SiteSetting.findOneAndUpdate({key:"platform"},{$set:{"appearance.icons":values.map(([k,value])=>({k,value})),"appearance.hiddenSections":[...new Set(hiddenSections)]}},{upsert:true,new:true,runValidators:true});
  await recordAudit(req,"appearance.update","SiteSetting",item.id);
  res.json(publicAppearance(item.appearance));
}));
router.post("/site-appearance/images/:key",allowRoles("super_admin","admin","editor"),uploadCertificate,asyncRoute(async(req,res)=>{
  const k=req.params.key;
  if(!SITE_IMAGE_KEYS.has(k)||!req.file||!req.file.mimetype.startsWith("image/")) throw invalid("Invalid website image");
  const image=await saveImages({certificateFile:[req.file]},"site-content",[["certificateFile","url",2000,2000]]);
  let item;
  try {
    item=await SiteSetting.findOne({key:"platform"})||new SiteSetting({key:"platform"});
    const images=(item.appearance?.images||[]).filter(x=>x.k!==k).map(x=>({k:x.k,url:x.url}));
    item.set("appearance.images",[...images,{k,url:image.fields.url}]);
    await item.save();
  } catch(error) {await image.cleanup();throw error;}
  await recordAudit(req,"appearance.image.update","SiteSetting",item.id,{key:k});
  res.json(publicAppearance(item.appearance));
}));
router.delete("/site-appearance/images/:key",allowRoles("super_admin","admin","editor"),asyncRoute(async(req,res)=>{
  const k=req.params.key;
  if(!SITE_IMAGE_KEYS.has(k))throw invalid("Invalid website image key");
  const item=await SiteSetting.findOneAndUpdate({key:"platform"},{$pull:{"appearance.images":{k}}},{new:true});
  if(item)await recordAudit(req,"appearance.image.reset","SiteSetting",item.id,{key:k});
  res.json(publicAppearance(item?.appearance));
}));

// ---- Accredited centers ---------------------------------------------------
const CENTER_FIELDS = ["name", "slug", "city", "country", "address", "summary", "description", "services", "phone", "whatsapp", "email", "website", "mapUrl", "accreditedSince", "active", "sortOrder"];
const invalid = message => Object.assign(new Error(message), { status: 400 });
function centerPayload(req) {
  let source = req.body;
  if (req.is("multipart/form-data")) { try { source = JSON.parse(req.body.payload); } catch { throw invalid("Invalid center data"); } }
  if (!source || typeof source !== "object" || Array.isArray(source)) throw invalid("Invalid center data");
  const data = Object.fromEntries(Object.entries(source).filter(([k]) => CENTER_FIELDS.includes(k)));
  if (data.services !== undefined) {
    if (!Array.isArray(data.services) || data.services.length > 50) throw invalid("Invalid services");
    data.services = data.services.map(s => ({ ar: String(s?.ar || "").trim(), en: String(s?.en || "").trim() })).filter(s => s.ar || s.en);
  }
  if (data.slug !== undefined) data.slug = categorySlug(data.slug);
  if (data.sortOrder !== undefined) data.sortOrder = Number(data.sortOrder) || 0;
  if (data.active !== undefined) data.active = Boolean(data.active);
  return data;
}
const CENTER_IMAGES = [["logo", "logoUrl", 600, 600], ["cover", "coverUrl", 1800, 1200]];

router.get("/centers", asyncRoute(async (_req, res) => res.json(await Center.find().sort({ sortOrder: 1, createdAt: -1 }).lean())));
router.post("/centers", allowRoles("super_admin", "admin", "editor"), uploadCenterAssets, asyncRoute(async (req, res) => {
  const data = centerPayload(req);
  if (!data.name?.ar?.trim() || !data.name?.en?.trim()) return res.status(400).json({ message: "Arabic and English center names are required" });
  data.slug = data.slug || categorySlug(data.name.en);
  const uploads = await saveImages(req.files, "centers", CENTER_IMAGES);
  let item;
  try { item = await Center.create({ ...data, ...uploads.fields }); } catch (error) { await uploads.cleanup(); throw error; }
  await recordAudit(req, "center.create", "Center", item.id);
  res.status(201).json(item);
}));
router.patch("/centers/:id", allowRoles("super_admin", "admin", "editor"), uploadCenterAssets, asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Center not found" });
  const data = centerPayload(req);
  const before = await Center.findById(req.params.id).lean();
  if (!before) return res.status(404).json({ message: "Center not found" });
  const uploads = await saveImages(req.files, "centers", CENTER_IMAGES);
  let item;
  try { item = await Center.findByIdAndUpdate(req.params.id, { $set: { ...data, ...uploads.fields } }, { new: true, runValidators: true }); } catch (error) { await uploads.cleanup(); throw error; }
  for (const [, target] of CENTER_IMAGES) if (uploads.fields[target] && before[target]) await removeUpload(before[target]);
  await recordAudit(req, "center.update", "Center", item.id);
  res.json(item);
}));
router.delete("/centers/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Center not found" });
  const item = await Center.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Center not found" });
  await Promise.all([removeUpload(item.logoUrl), removeUpload(item.coverUrl)]);
  await recordAudit(req, "center.delete", "Center", item.id, { name: item.name?.en });
  res.json({ deleted: true });
}));

// ---- Student records: student number + certificate image ------------------
async function uniqueCertificateNumber() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i++) {
    const candidate = `IARD-${year}-${crypto.randomInt(100000, 1000000)}`;
    if (!await Certificate.exists({ certificateNumber: candidate })) return candidate;
  }
  throw invalid("Could not generate a certificate number, try again");
}

router.get("/student-records", asyncRoute(async (req, res) => {
  const { page, limit, skip } = pagination(req.query, 12);
  const filter = {};
  if (req.query.q) {
    const q = String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const students = await Student.find({ $or: [{ studentId: { $regex: q, $options: "i" } }, { "fullName.ar": { $regex: q, $options: "i" } }, { "fullName.en": { $regex: q, $options: "i" } }] }).select("_id").lean();
    filter.$or = [{ certificateNumber: { $regex: q, $options: "i" } }, { student: { $in: students.map(s => s._id) } }];
  }
  const [items, total] = await Promise.all([
    Certificate.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("student", "studentId fullName").lean(),
    Certificate.countDocuments(filter),
  ]);
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.post("/student-records", allowRoles("super_admin", "admin", "editor"), uploadStudentRecord, asyncRoute(async (req, res) => {
  const studentId = normalizeCode(req.body.studentId);
  const certificateUpload = req.files?.certificateFile?.[0];
  const transcriptUpload = req.files?.transcriptFile?.[0];
  if (!studentId) return res.status(400).json({ message: "Student number is required" });
  if (!certificateUpload) return res.status(400).json({ message: "Certificate image is required" });
  const nameAr = String(req.body.nameAr || "").trim(), nameEn = String(req.body.nameEn || "").trim();
  let certificateNumber = normalizeCode(req.body.certificateNumber);
  if (certificateNumber && await Certificate.exists({ certificateNumber })) return res.status(409).json({ message: `Certificate number ${certificateNumber} already exists` });
  certificateNumber ||= await uniqueCertificateNumber();

  const course = await optionalPublishedCourse(req.body.courseId);
  let student = await Student.findOne({ studentId });
  if (!student) student = await Student.create({ studentId, fullName: { ar: nameAr, en: nameEn || nameAr }, status: "active", publicProfile: true });
  else if (nameAr || nameEn) { student.fullName = { ar: nameAr || student.fullName?.ar, en: nameEn || student.fullName?.en }; student.status = "active"; await student.save(); }

  const file = await saveCertificateFile(certificateUpload);
  let transcript = null;
  try {
    if (transcriptUpload) transcript = await saveCertificateFile(transcriptUpload);
  } catch (error) {
    await Promise.all([removeUpload(file.originalFileUrl), removeUpload(file.optimizedImageUrl)]);
    throw error;
  }
  const uploaded = [file.originalFileUrl, file.optimizedImageUrl, transcript?.originalFileUrl, transcript?.optimizedImageUrl];
  let item;
  try {
    item = await Certificate.create({
      certificateNumber,
      student: student._id,
      ...(course ? { course: course._id } : {}),
      courseTitle: { ar: String(req.body.courseTitleAr || course?.title?.ar || "").trim(), en: String(req.body.courseTitleEn || course?.title?.en || "").trim() },
      issueDate: req.body.issueDate || new Date(),
      status: "verified",
      ...file,
      ...(transcript ? { transcript } : {}),
    });
  } catch (error) {
    await Promise.all(uploaded.map(removeUpload));
    throw error;
  }
  await recordAudit(req, "student-record.create", "Certificate", item.id, { studentId, certificateNumber });
  res.status(201).json(await item.populate("student", "studentId fullName"));
}));

router.delete("/student-records/:id", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Record not found" });
  const item = await Certificate.findByIdAndDelete(req.params.id);
  if (!item) return res.status(404).json({ message: "Record not found" });
  await Promise.all([item.originalFileUrl, item.optimizedImageUrl, item.transcript?.originalFileUrl, item.transcript?.optimizedImageUrl].map(removeUpload));
  // A student that only existed for this record disappears with it.
  if (!await Certificate.exists({ student: item.student })) await Student.findByIdAndDelete(item.student);
  await recordAudit(req, "student-record.delete", "Certificate", item.id, { certificateNumber: item.certificateNumber });
  res.json({ deleted: true });
}));

router.get("/settings", asyncRoute(async (_req, res) => res.json(await SiteSetting.findOne({ key: "platform" }).lean() || {})));
router.put("/settings", allowRoles("super_admin", "admin"), asyncRoute(async (req, res) => {
  delete req.body._id;
  delete req.body.key;
  const item = await SiteSetting.findOneAndUpdate({ key: "platform" }, { ...req.body, key: "platform" }, { upsert: true, new: true, runValidators: true });
  await recordAudit(req, "settings.update", "SiteSetting", item.id);
  res.json(item);
}));
router.get("/activity", allowRoles("super_admin", "admin"), list(AuditLog, 30));
router.get("/administrators", allowRoles("super_admin"), asyncRoute(async (_req, res) => res.json(await User.find().select("name email role active lastLoginAt createdAt").lean())));

export default router;
