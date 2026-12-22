import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";

let configured = false;

function ensureCloudinary() {
  if (configured) return;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string,
  options: { optimize?: boolean; maxDim?: number; quality?: number } = {}
): Promise<string> {
  ensureCloudinary();
  const { optimize = true, maxDim = 1400, quality = 85 } = options;

  let finalBuffer = buffer;
  let format = "webp";

  if (optimize) {
    try {
      const img = sharp(buffer, { animated: false });
      const meta = await img.metadata();
      if (meta.format === "gif" && meta.pages && meta.pages > 1) {
        format = "gif";
      } else {
        finalBuffer = await img
          .rotate()
          .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
          .webp({ quality })
          .toBuffer();
      }
    } catch {
      // Fallback to raw buffer if sharp fails on unusual format
    }
  }

  return await new Promise<string>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        format: format === "gif" ? undefined : "webp",
      },
      (err, res) => {
        if (err || !res?.secure_url) {
          reject(err || new Error("Cloudinary upload failed"));
        } else {
          resolve(res.secure_url);
        }
      }
    );
    stream.end(finalBuffer);
  });
}

export async function uploadKnotImageOptimized(buffer: Buffer, mime: string): Promise<string> {
  ensureCloudinary();
  if (mime === "image/gif") {
    return uploadBufferToCloudinary(buffer, "knotspot/knot_images", { optimize: false });
  }

  const targetBytes = 150 * 1024;
  let dim = 1280;
  let output: Buffer = buffer;
  const qualities = [82, 76, 70, 64, 58, 52];

  for (let round = 0; round < 3; round++) {
    for (const q of qualities) {
      output = await sharp(buffer)
        .rotate()
        .resize(dim, dim, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: q })
        .toBuffer();
      if (output.byteLength <= targetBytes) {
        return uploadBufferToCloudinary(output, "knotspot/knot_images", { optimize: false });
      }
    }
    dim = Math.max(720, Math.floor(dim * 0.85));
  }

  return uploadBufferToCloudinary(output, "knotspot/knot_images", { optimize: false });
}

export async function uploadBase64ToCloudinary(
  base64Data: string,
  folder: string
): Promise<string> {
  const cleanBase64 = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
  const buffer = Buffer.from(cleanBase64, "base64");
  return uploadBufferToCloudinary(buffer, folder, { optimize: true });
}

export function applyCloudinaryTransform(url: string | null | undefined, transform: string): string {
  if (!url) return "";
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    return url.replace("/upload/", `/upload/${transform}/`);
  }
  return url;
}
