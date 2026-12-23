import sanitizeHtml from "sanitize-html";

export const KNOT_MAX_IMAGES = 4;
export const KNOT_MAX_PLAIN_LENGTH = 5000;
export const KNOT_MAX_RAW_LENGTH = 20000;
export const KNOT_COMMENT_MAX_LENGTH = 1200;

export function sanitizeKnotHtml(rawHtml: string): {
  html: string;
  plainText: string;
  imageCount: number;
} {
  const normalized = rawHtml
    .replace(/<div(\b[^>]*)>/gi, "<p$1>")
    .replace(/<\/div>/gi, "</p>");

  let imageCount = 0;

  const clean = sanitizeHtml(normalized, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "span",
      "ul",
      "ol",
      "li",
      "h2",
      "a",
      "img",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt"],
      span: ["class"],
    },
    allowedClasses: {
      span: ["knot-inline-heading"],
    },
    allowedSchemes: ["http", "https"],
    transformTags: {
      b: "strong",
      i: "em",
      a: (_tagName, attribs): sanitizeHtml.Tag => {
        const href = attribs.href || "";
        if (!href.startsWith("http://") && !href.startsWith("https://")) {
          const empty: Record<string, string> = {};
          return { tagName: "span", attribs: empty };
        }
        return {
          tagName: "a",
          attribs: {
            href,
            target: "_blank",
            rel: "noopener noreferrer nofollow",
          },
        };
      },
      img: (_tagName, attribs): sanitizeHtml.Tag => {
        const src = attribs.src || "";
        if (!src.startsWith("https://res.cloudinary.com/")) {
          const empty: Record<string, string> = {};
          return { tagName: "span", attribs: empty };
        }
        imageCount++;
        return {
          tagName: "img",
          attribs: {
            src,
            alt: attribs.alt || "Knot image",
          },
        };
      },
    },
  });

  const plainText = sanitizeHtml(clean, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim();

  return { html: clean.trim(), plainText, imageCount };
}

export function slugifyKnotTitle(title: string): string {
  const s = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return s || "knot";
}

export function compactAge(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  if (hours < 24) return remMin ? `${hours}h ${remMin}m ago` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) {
    const remHours = hours % 24;
    return remHours ? `${days}d ${remHours}h ago` : `${days}d ago`;
  }
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return `${weeks}w ago`;
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return `${months}mo ago`;
  }
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}
