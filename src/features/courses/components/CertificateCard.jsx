import React, { useLayoutEffect, useRef, useState } from "react";
import inzaarLogo from "@/assets/icons/logo.png";
import CertificateStudentName from "./CertificateStudentName";
import {
  CERTIFICATE_WIDTH,
  CERTIFICATE_HEIGHT,
  CERTIFICATE_QR_LOGO_SIZE,
  DEFAULT_CERTIFICATE_TEMPLATE,
  certificateDate,
} from "@/lib/certificate";

// Measure text in the export canvas, independently of the browser viewport.
function FittedText({
  children,
  box,
  max = 34,
  min = 12,
  serif = false,
  fontFamily,
  fontWeight,
  color = "#0b2e4b",
  testId,
  alignBottom = false,
}) {
  const ref = useRef(null);
  const textRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  useLayoutEffect(() => {
    let cancelled = false;
    setReady(false);
    document.fonts.ready.then(() => {
      if (cancelled || !ref.current) return;
      const node = ref.current;
      const text = textRef.current;
      const overflows = () =>
        text.scrollHeight > node.clientHeight + 1 ||
        text.scrollWidth > node.clientWidth + 1 ||
        node.scrollHeight > node.clientHeight + 1 ||
        node.scrollWidth > node.clientWidth + 1;
      let size = max;
      node.style.fontSize = size + "px";
      while (size > min && overflows()) {
        node.style.fontSize = --size + "px";
      }
      setError(overflows());
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [children, max, min, alignBottom, fontFamily, fontWeight]);
  return (
    <div
      ref={ref}
      data-certificate-field={testId}
      data-fit-ready={String(ready)}
      data-fit-error={String(error)}
      dir="auto"
      style={{
        position: "absolute",
        ...box,
        textAlign: "center",
        color,
        fontFamily:
          fontFamily ||
          (serif ? 'Georgia, "Times New Roman", serif' : "Arial, sans-serif"),
        fontWeight: fontWeight ?? (serif ? 700 : 400),
        fontSize: max,
        lineHeight: 1.22,
        paddingBottom: alignBottom ? 2 : 0,
        display: "flex",
        flexDirection: "column",
        justifyContent: alignBottom ? "flex-end" : "flex-start",
        whiteSpace: "pre-line",
        overflowWrap: "anywhere",
        boxSizing: "border-box",
      }}
    >
      <span
        ref={textRef}
        style={{ display: "block", width: "100%", flexShrink: 0 }}
      >
        {children}
      </span>
    </div>
  );
}
const CertificateCard = React.forwardRef(function CertificateCard(
  {
    studentName,
    studentTitle,
    courseName,
    issuedAt,
    completedAt,
    templateUrl,
    studentId,
    batchId,
    moderatorId,
    year,
    fromDate,
    toDate,
    qrDataUrl,
  },
  ref,
) {
  return (
    <div
      ref={ref}
      data-certificate-canvas
      dir="ltr"
      style={{
        position: "relative",
        width: CERTIFICATE_WIDTH,
        height: CERTIFICATE_HEIGHT,
        minWidth: CERTIFICATE_WIDTH,
        flexShrink: 0,
        background: "#f5f2e9",
        isolation: "isolate",
        fontSynthesis: "none",
      }}
    >
      <img
        alt=""
        crossOrigin="anonymous"
        src={templateUrl || DEFAULT_CERTIFICATE_TEMPLATE}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          maxWidth: "none",
        }}
      />
      {qrDataUrl && (
        <div
          data-certificate-qr
          style={{
            position: "absolute",
            left: "82%",
            top: "9%",
            width: "10.6%",
            height: "15%",
          }}
        >
          <img
            alt="Certificate reference QR code"
            src={qrDataUrl}
            style={{
              display: "block",
              imageRendering: "pixelated",
              width: "100%",
              height: "100%",
              maxWidth: "none",
            }}
          />
          <img
            alt="Inzaar logo"
            src={inzaarLogo}
            style={{
              position: "absolute",
              left: (100 - CERTIFICATE_QR_LOGO_SIZE) / 2 + "%",
              top: (100 - CERTIFICATE_QR_LOGO_SIZE) / 2 + "%",
              width: CERTIFICATE_QR_LOGO_SIZE + "%",
              height: CERTIFICATE_QR_LOGO_SIZE + "%",
              objectFit: "contain",
              padding: "1.5%",
              boxSizing: "border-box",
              maxWidth: "none",
            }}
          />
        </div>
      )}
      <FittedText
        testId="reference"
        max={11}
        min={8}
        box={{ left: "78%", top: "24.6%", width: "18%", height: "9%" }}
      >
        {"Batch: " +
          (batchId || "—") +
          "\nModerator: " +
          (moderatorId || "Unassigned") +
          "\nStudent: " +
          (studentId || "—") +
          "\nYear: " +
          (year || "—")}
      </FittedText>
      <CertificateStudentName
        studentName={studentName}
        studentTitle={studentTitle}
      />
      <FittedText
        testId="course-title"
        serif
        max={43}
        min={15}
        box={{ left: "17%", top: "54.3%", width: "66%", height: "7.8%" }}
      >
        {courseName}
      </FittedText>
      <FittedText
        testId="batch"
        max={23}
        min={13}
        box={{ left: "22%", top: "62.6%", width: "56%", height: "3.2%" }}
      >
        {"Batch ID: " + (batchId || "—")}
      </FittedText>
      <FittedText
        testId="batch-dates"
        max={21}
        min={12}
        box={{ left: "22%", top: "66.1%", width: "56%", height: "3.1%" }}
      >
        {"FROM " +
          certificateDate(fromDate) +
          "    TO " +
          certificateDate(toDate)}
      </FittedText>
      <FittedText
        testId="issued-at"
        max={25}
        min={14}
        box={{ left: "13.5%", top: "75.4%", width: "25.6%", height: "3.1%" }}
      >
        {certificateDate(issuedAt || completedAt)}
      </FittedText>
    </div>
  );
});
export default CertificateCard;
