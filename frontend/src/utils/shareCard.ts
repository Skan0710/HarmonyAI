export interface ShareCardContent {
  eyebrow: string;
  title: string;
  subtitle?: string;
  sections: { label: string; items: string[] }[];
}

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 90;

const fitText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
};

const renderShareCard = (content: ShareCardContent): Promise<Blob> => {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not supported in this browser'));

  const maxWidth = WIDTH - MARGIN * 2;
  ctx.fillStyle = '#0b0a09';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = ctx.createRadialGradient(150, 80, 0, 150, 80, 900);
  glow.addColorStop(0, 'rgba(255,106,67,0.35)');
  glow.addColorStop(1, 'rgba(255,106,67,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = '#d9a15b';
  ctx.font = '600 30px Inter, sans-serif';
  ctx.fillText(content.eyebrow.toUpperCase(), MARGIN, 150);
  ctx.fillStyle = '#f5f1ea';
  ctx.font = '600 76px Fraunces, Georgia, serif';
  ctx.fillText(fitText(ctx, content.title, maxWidth), MARGIN, 245);

  let y = 305;
  if (content.subtitle) {
    ctx.fillStyle = 'rgba(245,241,234,0.68)';
    ctx.font = '400 32px Inter, sans-serif';
    ctx.fillText(fitText(ctx, content.subtitle, maxWidth), MARGIN, y);
    y += 40;
  }

  for (const section of content.sections) {
    if (section.items.length === 0) continue;
    y += 60;
    if (y > HEIGHT - 180) break;
    ctx.fillStyle = '#ff6a43';
    ctx.font = '600 28px Inter, sans-serif';
    ctx.fillText(section.label.toUpperCase(), MARGIN, y);
    ctx.fillStyle = '#f5f1ea';
    ctx.font = '500 42px Inter, sans-serif';
    for (const item of section.items) {
      y += 58;
      if (y > HEIGHT - 120) break;
      ctx.fillText(fitText(ctx, item, maxWidth), MARGIN, y);
    }
  }

  ctx.fillStyle = 'rgba(245,241,234,0.42)';
  ctx.font = '500 28px Inter, sans-serif';
  ctx.fillText('HarmonyAI', MARGIN, HEIGHT - 60);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't create image. Try again."))), 'image/png');
  });
};

/** Uses the native share sheet when it accepts files, otherwise downloads the PNG. */
export const shareOrDownloadCard = async (
  content: ShareCardContent,
  filename: string
): Promise<'shared' | 'downloaded' | 'cancelled'> => {
  const blob = await renderShareCard(content);
  const file = new File([blob], filename, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: content.title });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
};
