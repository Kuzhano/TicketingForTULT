import { BadRequestException } from '@nestjs/common';

type Body = Record<string, unknown>;

export function ensureObject(body: unknown): Body {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Body request harus berupa objek JSON');
  }
  return body as Body;
}

export function requiredString(body: Body, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new BadRequestException(`Field "${key}" wajib diisi (string)`);
  }
  return value.trim();
}

export function optionalString(body: Body, key: string): string | undefined {
  const value = body[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new BadRequestException(`Field "${key}" harus berupa string`);
  }
  return value.trim();
}

export function optionalDate(body: Body, key: string): Date | undefined {
  const value = body[key];
  if (value === undefined || value === null || value === '') return undefined;
  const date = new Date(value as string);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
    throw new BadRequestException(
      `Field "${key}" harus berupa tanggal ISO 8601 yang valid`,
    );
  }
  return date;
}

export function parseIntInRange(
  raw: string | undefined,
  name: string,
  min: number,
  max: number,
): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new BadRequestException(
      `"${name}" harus berupa bilangan bulat ${min}-${max}`,
    );
  }
  return value;
}
