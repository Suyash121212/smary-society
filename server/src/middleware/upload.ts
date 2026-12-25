import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { env } from '../config/env';
import { AppError } from './errorHandler';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function createImageStorage(folder: string) {
  return new CloudinaryStorage({
    cloudinary,
    params: {
      folder: `smart-society/${folder}`,
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
      transformation: [{ quality: 'auto', fetch_format: 'auto' }],
    } as object,
  });
}

function createAttachmentStorage(folder: string) {
  return new CloudinaryStorage({
    cloudinary,
    params: async (_req: Express.Request, file: Express.Multer.File) => {
      const isRaw =
        file.mimetype === 'application/pdf' ||
        file.mimetype === 'application/msword' ||
        file.mimetype ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

      return {
        folder: `smart-society/${folder}`,
        resource_type: isRaw ? 'raw' : 'image',
        allowed_formats: isRaw ? ['pdf', 'doc', 'docx'] : ['jpg', 'jpeg', 'png', 'webp'],
        ...(isRaw ? {} : { transformation: [{ quality: 'auto', fetch_format: 'auto' }] }),
      };
    },
  });
}

export const uploadComplaintImage = multer({
  storage: createImageStorage('complaints'),
  limits: { fileSize: env.MAX_IMAGE_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIMES.has(file.mimetype)) {
      cb(new AppError(400, 'Only JPG, PNG, WEBP, and GIF images are allowed for complaints'));
      return;
    }
    cb(null, true);
  },
});

export const uploadAnnouncementAttachment = multer({
  storage: createAttachmentStorage('announcements'),
  limits: { fileSize: env.MAX_ATTACHMENT_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ATTACHMENT_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          'Only images (JPG, PNG, WEBP) and documents (PDF, DOC, DOCX) are allowed'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export function getUploadedFileUrl(file: Express.Multer.File): string {
  return (file as Express.Multer.File & { path: string }).path;
}

export async function deleteUploadedFile(url: string | null | undefined): Promise<void> {
  if (!url) return;

  try {
    const match = url.match(
      /\/(?:image|raw|video)\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/
    );
    if (!match) return;

    const publicId = match[1];
    const resourceType = url.includes('/raw/')
      ? 'raw'
      : url.includes('/video/')
        ? 'video'
        : 'image';

    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch {
    // best-effort — do not propagate cleanup failures
  }
}
