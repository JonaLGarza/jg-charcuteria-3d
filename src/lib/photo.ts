const WIDTH = 1200;
const SCENE = 780;
const MARGIN = 72;

/** Breaks text into lines that fit `width`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return [...lines, line];
}

/** Turns a render of the board into a picture worth sharing: shop name on top, ingredients below. */
export async function composePhoto(render: (width: number, height: number) => HTMLCanvasElement, ingredients: string): Promise<Blob> {
  await Promise.all([document.fonts.load('80px "Bagel Fat One"'), document.fonts.load('34px "Onest Variable"')]);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const body = '500 34px "Onest Variable", sans-serif';
  ctx.font = body;
  const lines = wrap(ctx, ingredients, WIDTH - MARGIN * 2);

  const top = 190;
  canvas.width = WIDTH;
  canvas.height = top + SCENE + 40 + lines.length * 48 + MARGIN;
  ctx.fillStyle = "#f4b8b2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#43101a";
  ctx.textAlign = "center";
  ctx.font = '400 84px "Bagel Fat One", sans-serif';
  ctx.fillText("JG Charcutería", WIDTH / 2, 142);
  ctx.drawImage(render(WIDTH, SCENE), 0, top);
  ctx.font = body;
  lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, top + SCENE + 64 + i * 48));

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Empty photo"))), "image/jpeg", 0.92));
}

/** Phones get their share sheet, which can save to the gallery; everything else downloads the file. */
export async function savePhoto(blob: Blob) {
  const file = new File([blob], "mi-tabla-jg-charcuteria.jpg", { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
