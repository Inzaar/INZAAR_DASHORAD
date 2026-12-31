import caveatURL from "@/assets/fonts/Caveat-Variable.ttf?url";

let fontPromise;

// Load the bundled font before measuring names, and embed the same bytes in exports.
export function certificateFontCSS() {
  if (!fontPromise) {
    fontPromise = (async () => {
      const response = await fetch(caveatURL);
      if (!response.ok) throw new Error("Font download failed");
      const bytes = await response.arrayBuffer();
      const face = new FontFace("Caveat", bytes, {
        style: "normal",
        weight: "400 700",
      });
      await face.load();
      document.fonts.add(face);
      const dataURL = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(new Blob([bytes], { type: "font/ttf" }));
      });
      return (
        '@font-face{font-family:"Caveat";font-style:normal;font-weight:400 700;src:url("' +
        dataURL +
        '") format("truetype");}'
      );
    })().catch(() => {
      fontPromise = undefined;
      throw new Error(
        "The certificate name font could not be loaded. Please retry.",
      );
    });
  }
  return fontPromise;
}
