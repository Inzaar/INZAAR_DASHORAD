import React, { useLayoutEffect, useRef, useState } from "react";
import { CERTIFICATE_WIDTH, CERTIFICATE_HEIGHT } from "@/lib/certificate";
import { certificateFontCSS } from "@/lib/certificateFonts";

const width = CERTIFICATE_WIDTH * 0.59;
const top = CERTIFICATE_HEIGHT * 0.395;
const height = CERTIFICATE_HEIGHT * (0.473 - 0.395);
const inkGap = 3;
const maxFontSize = 92;

function displayName(name, title) {
  const clean = String(name || "")
    .trim()
    .replace(/\s+/g, " ");
  return title
    ? title + " " + clean.replace(/^(?:mr\.?|mrs\.?|miss|ms\.?)\s+/i, "")
    : clean;
}

function wrapName(context, name, availableWidth) {
  const lines = [];
  let line = "";
  for (const word of name.split(" ")) {
    if (context.measureText(word).width > availableWidth) return null;
    const next = line ? line + " " + word : word;
    if (line && context.measureText(next).width > availableWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// Canvas ink metrics place the visible letters near the underline, independent
// of Caveat's extra space in its CSS line box. The exported canvas is 2x resolution.
export default function CertificateStudentName({ studentName, studentTitle }) {
  const canvasRef = useRef(null);
  const [layout, setLayout] = useState(null);
  const name = displayName(studentName, studentTitle);
  useLayoutEffect(() => {
    let cancelled = false;
    setLayout(null);
    certificateFontCSS()
      .then(() => {
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");
        context.setTransform(2, 0, 0, 2, 0, 0);
        context.clearRect(0, 0, width, height);
        context.fillStyle = "#003296";
        context.textAlign = "left";
        context.textBaseline = "alphabetic";
        context.direction = /^\p{Script=Arabic}/u.test(name) ? "rtl" : "ltr";
        for (let size = maxFontSize; size >= 16; size--) {
          context.font = "400 " + size + 'px "Caveat", cursive';
          const lines = wrapName(context, name, width - 8);
          if (!lines || !lines.length || lines.length > 2) continue;
          const metrics = lines.map((line) => context.measureText(line));
          const spacing = size * 0.1;
          const totalHeight =
            metrics.reduce(
              (sum, metric) =>
                sum +
                metric.actualBoundingBoxAscent +
                metric.actualBoundingBoxDescent,
              0,
            ) +
            spacing * (lines.length - 1);
          if (
            totalHeight > height - inkGap * 2 ||
            metrics.some(
              (metric) =>
                metric.actualBoundingBoxLeft + metric.actualBoundingBoxRight >
                width - 8,
            )
          )
            continue;
          let inkTop = height - inkGap - totalHeight;
          lines.forEach((line, index) => {
            const metric = metrics[index];
            const x =
              width / 2 +
              (metric.actualBoundingBoxLeft - metric.actualBoundingBoxRight) /
                2;
            context.fillText(line, x, inkTop + metric.actualBoundingBoxAscent);
            inkTop +=
              metric.actualBoundingBoxAscent +
              metric.actualBoundingBoxDescent +
              spacing;
          });
          setLayout({ size, lines: lines.length, error: false });
          return;
        }
        setLayout({ size: 16, lines: 0, error: true });
      })
      .catch(() => {
        if (!cancelled) setLayout({ size: 16, lines: 0, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [name]);

  return (
    <canvas
      ref={canvasRef}
      width={Math.round(width * 2)}
      height={Math.round(height * 2)}
      role="img"
      aria-label={name}
      data-certificate-field="student-name"
      data-fit-ready={String(Boolean(layout))}
      data-fit-error={String(Boolean(layout?.error))}
      data-ink-bottom-gap={inkGap}
      data-name-lines={layout?.lines || 0}
      style={{
        position: "absolute",
        left: "20.5%",
        top,
        width,
        height,
        fontFamily: '"Caveat", cursive',
        fontWeight: 400,
        fontSize: layout?.size || maxFontSize,
        color: "#003296",
        display: "block",
      }}
    >
      {name}
    </canvas>
  );
}
