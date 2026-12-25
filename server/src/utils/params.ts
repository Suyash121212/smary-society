import { AppError } from '../middleware/errorHandler';

export function parsePositiveIntId(raw: string | string[] | undefined, label = 'ID'): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value)) {
    throw new AppError(400, `Invalid ${label}: must be a positive integer`);
  }
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new AppError(400, `Invalid ${label}: must be a positive integer`);
  }
  return num;
}
