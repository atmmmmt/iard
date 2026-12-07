import express from "express";
import rateLimit from "express-rate-limit";
import { Center, Certificate, Course, SiteSetting, Student, TrainerAccreditation } from "../models/index.js";
import { asyncRoute, normalizeCode, pagination, publicStudent } from "../utils.js";

const router = express.Router();
const verifyLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 40, legacyHeaders: false, message: { message: "Too many verification requests" } });

router.get("/courses", asyncRoute(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { status: "published" };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.programType === "diploma") filter.programType = "diploma";
  if (req.query.programType === "training") filter.programType = { $ne: "diploma" };
  if (req.query.difficulty) filter.difficulty = req.query.difficulty;
  if (req.query.mode === "online") filter.deliveryMode = { $in: ["online", "hybrid"] };
  if (req.query.mode === "offline") filter.deliveryMode = { $in: ["offline", "hybrid"] };
  if (req.query.q) {
    const q = String(req.query.q);
    filter.$or = [{ "title.ar": { $regex: q, $options: "i" } }, { "title.en": { $regex: q, $options: "i" } }, { code: { $regex: q, $options: "i" } }];
  }
  const [items, total] = await Promise.all([
    Course.find(filter).sort({ featured: -1, sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Course.countDocuments(filter),
  ]);
  res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get("/courses/:slug", asyncRoute(async (req, res) => {
  const item = await Course.findOne({ slug: req.params.slug, status: "published" }).lean();
  item ? res.json(item) : res.status(404).json({ message: "Course not found" });
}));

router.get("/centers", asyncRoute(async (_req, res) => {
  res.json(await Center.find({ active: true }).sort({ sortOrder: 1, createdAt: -1 }).lean());
}));

router.get("/centers/:slug", asyncRoute(async (req, res) => {
  const item = await Center.findOne({ slug: String(req.params.slug).toLowerCase(), active: true }).lean();
  item ? res.json(item) : res.status(404).json({ message: "Center not found" });
}));

const publicCertificate = c => ({
  certificateNumber: c.certificateNumber,
  courseTitle: c.courseTitle,
  issueDate: c.issueDate,
  imageUrl: c.optimizedImageUrl || (c.mimeType?.startsWith("image/") ? c.originalFileUrl : null),
  fileUrl: c.originalFileUrl,
  mimeType: c.mimeType,
  transcriptImageUrl: c.transcript?.optimizedImageUrl || (c.transcript?.mimeType?.startsWith("image/") ? c.transcript?.originalFileUrl : null) || null,
  transcriptFileUrl: c.transcript?.originalFileUrl || null,
  transcriptMimeType: c.transcript?.mimeType || null,
});

/** One search box: a student number returns all of the student's certificates; a certificate number returns that one. */
router.get("/lookup", verifyLimit, asyncRoute(async (req, res) => {
  const q = normalizeCode(req.query.q);
  if (!q || q.length > 60) return res.status(400).json({ message: "Enter a student or certificate number" });
  const kind = String(req.query.type || "auto");
  if (!["student", "certificate", "auto"].includes(kind)) return res.status(400).json({ message: "Invalid lookup type" });
  const student = kind === "certificate" ? null : await Student.findOne({ studentId: q, status: "active", publicProfile: true }).lean();
  if (student) {
    const certificates = await Certificate.find({ student: student._id, status: "verified" }).sort({ issueDate: -1, createdAt: -1 }).lean();
    if (certificates.length) return res.json({ type: "student", student: { studentId: student.studentId, fullName: student.fullName }, certificates: certificates.map(publicCertificate) });
  }
  const certificate = kind === "student" ? null : await Certificate.findOne({ certificateNumber: q, status: "verified" }).populate("student", "studentId fullName status publicProfile").lean();
  if (certificate && certificate.student?.status === "active" && certificate.student?.publicProfile !== false) {
    return res.json({ type: "certificate", student: { studentId: certificate.student.studentId, fullName: certificate.student.fullName }, certificates: [publicCertificate(certificate)] });
  }
  res.status(404).json({ message: "No record found" });
}));

router.post("/verify", verifyLimit, asyncRoute(async (req, res) => {
  const studentId = normalizeCode(req.body.studentId), certificateNumber = normalizeCode(req.body.certificateNumber);
  if (!studentId && !certificateNumber) return res.status(400).json({ message: "Identifier required" });
  if (certificateNumber) {
    const c = await Certificate.findOne({ certificateNumber, status: "verified" }).select("certificateNumber").lean();
    return c ? res.json({ type: "certificate", id: c.certificateNumber, url: `/certificate/${c.certificateNumber}` }) : res.status(404).json({ message: "Not found" });
  }
  const s = await Student.findOne({ studentId, status: "active", publicProfile: true }).select("studentId").lean();
  return s ? res.json({ type: "student", id: s.studentId, url: `/student/${s.studentId}` }) : res.status(404).json({ message: "Not found" });
}));

router.get("/public/students/:studentId", verifyLimit, asyncRoute(async (req, res) => {
  const s = await Student.findOne({ studentId: normalizeCode(req.params.studentId), status: "active", publicProfile: true }).lean();
  if (!s) return res.status(404).json({ message: "Student not found" });
  const { page, limit, skip } = pagination(req.query, 6);
  const filter = { student: s._id, status: "verified" };
  if (req.query.q) {
    const q = String(req.query.q);
    filter.$or = [{ certificateNumber: { $regex: q, $options: "i" } }, { "courseTitle.ar": { $regex: q, $options: "i" } }, { "courseTitle.en": { $regex: q, $options: "i" } }];
  }
  const [certificates, total] = await Promise.all([
    Certificate.find(filter).sort({ issueDate: -1 }).skip(skip).limit(limit).lean(),
    Certificate.countDocuments(filter),
  ]);
  res.json({ student: publicStudent(s), certificates, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get("/public/certificates/:number", verifyLimit, asyncRoute(async (req, res) => {
  const c = await Certificate.findOne({ certificateNumber: normalizeCode(req.params.number), status: "verified" }).populate("student", "studentId fullName country city profilePhotoUrl publicProfile status").lean();
  if (!c || !c.student?.publicProfile || c.student.status !== "active") return res.status(404).json({ message: "Certificate not found" });
  res.json({ ...c, student: publicStudent(c.student) });
}));

router.get("/trainer-accreditations/:number", verifyLimit, asyncRoute(async (req, res) => {
  const number = normalizeCode(req.params.number);
  if (!number || number.length > 60) return res.status(400).json({ message: "Invalid accreditation number" });
  const item = await TrainerAccreditation.findOne({ accreditationNumber: number, active: true })
    .select("accreditationNumber trainerName trainingTitle issueDate expiryDate imageUrl").lean();
  if (!item) return res.status(404).json({ message: "Accreditation not found" });
  const today = new Date().toISOString().slice(0, 10);
  const starts = item.issueDate.toISOString().slice(0, 10);
  const ends = item.expiryDate.toISOString().slice(0, 10);
  res.json({ ...item, status: today < starts ? "pending" : today > ends ? "expired" : "verified" });
}));

router.get("/settings/public", asyncRoute(async (_req, res) => {
  const s = await SiteSetting.findOne({ key: "platform" }).lean() || {};
  const texts = Object.fromEntries((s.texts || []).map(({ k, ar, en, hidden }) => [k, { ar: ar || "", en: en || "", hidden: !!hidden }]));
  res.set("Cache-Control", "no-store");
  const appearance = {images:Object.fromEntries((s.appearance?.images||[]).map(x=>[x.k,x.url])),icons:Object.fromEntries((s.appearance?.icons||[]).map(x=>[x.k,x.value])),hiddenSections:s.appearance?.hiddenSections||[]};
  res.json({ academyName: s.academyName, tagline: s.tagline, contact: s.contact, social: s.social, texts, appearance });
}));

export default router;
