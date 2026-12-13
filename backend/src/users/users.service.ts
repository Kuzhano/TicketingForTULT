import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Field user yang aman dikirim ke client (tanpa password). */
export const publicUserSelect = {
  id: true,
  role: true,
  name: true,
  username: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findTechnicians() {
    return this.prisma.user.findMany({
      where: { role: 'teknisi' },
      select: publicUserSelect,
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
    if (!user) throw new NotFoundException(`User "${id}" tidak ditemukan`);
    return user;
  }
}
