import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { deleteUploadedFile, getUploadedFileUrl } from './upload';

type ValidationTarget = 'body' | 'query' | 'params';

export function validate(schema: ZodTypeAny, target: ValidationTarget = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      // Clean up any file already uploaded to Cloudinary before rejecting
      if (req.file) {
        void deleteUploadedFile(getUploadedFileUrl(req.file));
      }
      const zodError: ZodError = result.error;
      res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: zodError.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      });
      return;
    }
    req[target] = result.data;
    next();
  };
}
