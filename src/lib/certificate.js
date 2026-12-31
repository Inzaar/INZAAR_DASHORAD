import QRCode from "qrcode";
import axiosInstance from "@/api/axiosInstance";
import { uploadImage, saveCertificate } from "@/api/course";
import { certificateFontCSS } from "@/lib/certificateFonts";

export const CERTIFICATE_WIDTH = 1491;
export const CERTIFICATE_HEIGHT = 1055;
export const CERTIFICATE_QR_LOGO_SIZE = 20;
export const DEFAULT_CERTIFICATE_TEMPLATE =
  import.meta.env.BASE_URL + "certificates/all-courses-template.png";

export function certificateDate(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).format(new Date(value));
}
export function certificateQR(details) {
  return JSON.stringify({
    studentId: details.studentId,
    batchId: details.batchId,
    moderatorId: details.moderatorId,
    course: details.courseCode || details.courseName,
    issuedAt: certificateDate(details.issuedAt),
    year: details.year,
  });
}
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
function waitForImage(image) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      image.removeEventListener("load", loaded);
      image.removeEventListener("error", failed);
    };
    const failed = () => {
      cleanup();
      reject(new Error("Certificate template could not be loaded."));
    };
    const loaded = () => {
      if (!image.naturalWidth) return failed();
      cleanup();
      image.decode().then(resolve, reject);
    };
    const timer = setTimeout(failed, 15000);
    image.addEventListener("load", loaded, { once: true });
    image.addEventListener("error", failed, { once: true });
    if (image.complete) loaded();
  });
}
export async function waitForCertificate(getNode) {
  const deadline = Date.now() + 15000;
  let node;
  while (
    !(node = getNode()) ||
    node.querySelector('[data-fit-ready="false"]')
  ) {
    if (Date.now() > deadline)
      throw new Error(
        "Certificate layout could not be prepared. Please retry.",
      );
    await frame();
  }
  await document.fonts.ready;
  await Promise.all([...node.querySelectorAll("img")].map(waitForImage));
  if (node.querySelector('[data-fit-error="true"]'))
    throw new Error(
      "Certificate text is too long to fit. Please contact support.",
    );
  await frame();
  return node;
}
export async function generateCertificate({
  courseId,
  enrollmentId,
  studentUserId,
  render,
  getNode,
}) {
  const response = await axiosInstance.post(
    "/enrollments/my-courses/" + courseId + "/certificate-details",
    {
      enrollmentId,
      ...(studentUserId ? { studentUserId } : {}),
    },
  );
  const details = response.data.data;
  const qrPayload = certificateQR(details);
  const qrOptions = {
    type: "svg",
    width: 480,
    margin: 4,
    // Reserve extra recovery capacity for the centered Inzaar logo.
    errorCorrectionLevel: "H",
    color: { dark: "#000000ff", light: "#00000000" },
  };
  const qrSVG = await QRCode.toString(qrPayload, qrOptions);
  const qrDataUrl =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSVG);
  const fontEmbedCSS = await certificateFontCSS();
  render({ ...details, qrDataUrl });
  const node = await waitForCertificate(getNode);
  const { toBlob } = await import("html-to-image");
  const blob = await toBlob(node, {
    width: CERTIFICATE_WIDTH,
    height: CERTIFICATE_HEIGHT,
    pixelRatio: 1.5,
    fontEmbedCSS,
    backgroundColor: "#f5f2e9",
  });
  if (!blob) throw new Error("Certificate image could not be generated.");
  if (blob.size > 5 * 1024 * 1024)
    throw new Error("Certificate exceeds the upload size limit.");
  const uploaded = await uploadImage(
    new File([blob], "certificate.png", { type: "image/png" }),
  );
  if (!uploaded?.url) throw new Error("Certificate upload returned no URL.");
  await saveCertificate(courseId, uploaded.url, details.enrollmentId);
  return { ...details, qrDataUrl, certUrl: uploaded.url, blob };
}
export async function downloadCertificatePDF(blob, courseName) {
  const { jsPDF } = await import("jspdf");
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  pdf.addImage(data, "PNG", 0, 0, 297, 210);
  pdf.save(
    "Certificate_" +
      String(courseName || "Course").replace(/[^\p{L}\p{N}_-]+/gu, "_") +
      ".pdf",
  );
}
