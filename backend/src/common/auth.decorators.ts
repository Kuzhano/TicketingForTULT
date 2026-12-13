import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Role } from '../../generated/prisma/index.js';

export interface AuthUser {
  sub: string;
  username: string;
  name: string;
  role: Role;
}

export const IS_PUBLIC_KEY = 'isPublic';
/** Tandai endpoint yang tidak memerlukan token JWT. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
/** Batasi endpoint hanya untuk role tertentu. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Ambil payload user dari token JWT yang sudah diverifikasi. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
