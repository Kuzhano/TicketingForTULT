import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { AuthUser } from '../common/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    const valid = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !valid) {
      throw new UnauthorizedException('Username atau password salah');
    }

    const payload: AuthUser = {
      sub: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: { id: user.id, role: user.role, name: user.name, username: user.username },
    };
  }

  me(userId: string) {
    return this.usersService.findById(userId);
  }
}
