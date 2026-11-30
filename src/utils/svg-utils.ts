/**
 * Pure SVG generation utilities for Stream Deck LCD keys.
 * Generates lightweight data URIs without any native OS dependencies or canvas libraries.
 */

export interface TextElementOptions {
  text: string;
  fill?: string;
  fontSize?: number;
  fontWeight?: string | number;
  y?: number;
}

export interface KeySvgOptions {
  width?: number;
  height?: number;
  backgroundColor?: string;
  topText?: TextElementOptions | string;
  centerText?: TextElementOptions | string;
  bottomText?: TextElementOptions | string;
}

/**
 * Escapes special XML characters for safe SVG text embedding.
 */
export function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates an SVG data URI formatted as `data:image/svg+xml,...` suitable for action.setImage().
 */
export function createKeySvg(options: KeySvgOptions = {}): string {
  const width = options.width ?? 144;
  const height = options.height ?? 144;
  const backgroundColor = options.backgroundColor ?? "#000000";

  const elements: string[] = [];

  // Background rectangle
  elements.push(`<rect width="${width}" height="${height}" fill="${escapeXml(backgroundColor)}" rx="8" ry="8"/>`);

  // Top Text (e.g. cycle count "0/4", event title)
  if (options.topText) {
    const top = typeof options.topText === "string" ? { text: options.topText } : options.topText;
    const y = top.y ?? 34;
    const fontSize = top.fontSize ?? 20;
    const fill = top.fill ?? "#a0a0a0";
    const fontWeight = top.fontWeight ?? "600";
    elements.push(
      `<text x="${width / 2}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(fill)}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(top.text)}</text>`
    );
  }

  // Center Text (e.g. "25:00", "5d 12h", "48")
  if (options.centerText) {
    const center = typeof options.centerText === "string" ? { text: options.centerText } : options.centerText;
    const y = center.y ?? (options.topText ? (options.bottomText ? 72 : 82) : 72);
    const fontSize = center.fontSize ?? 36;
    const fill = center.fill ?? "#ffffff";
    const fontWeight = center.fontWeight ?? "bold";
    elements.push(
      `<text x="${width / 2}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(fill)}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(center.text)}</text>`
    );
  }

  // Bottom Text (e.g. status indicator, sub-label)
  if (options.bottomText) {
    const bottom = typeof options.bottomText === "string" ? { text: options.bottomText } : options.bottomText;
    const y = bottom.y ?? 118;
    const fontSize = bottom.fontSize ?? 18;
    const fill = bottom.fill ?? "#a0a0a0";
    const fontWeight = bottom.fontWeight ?? "500";
    elements.push(
      `<text x="${width / 2}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${escapeXml(fill)}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="${fontSize}" font-weight="${fontWeight}">${escapeXml(bottom.text)}</text>`
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${elements.join("")}</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
