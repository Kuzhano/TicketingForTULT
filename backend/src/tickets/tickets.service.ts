import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  TicketStatus,
} from '../../generated/prisma/index.js';
import type { AuthUser } from '../common/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { publicUserSelect } from '../users/users.service.js';

export interface CreateTicketInput {
  judul: string;
  lantai: string;
  ruangan: string;
  deskripsi: string;
  namaFileBukti?: string;
}

export interface TechnicianStatusInput {
  status: TicketStatus;
  catatanTeknisi?: string;
  namaFileFotoPerbaikan?: string;
}

export interface AdminStatusInput {
  status: TicketStatus;
  claimedAt?: Date;
  alasanPenolakan?: string;
}

/** Relasi yang selalu disertakan di response tiket. */
const ticketInclude = {
  pelapor: { select: publicUserSelect },
  teknisi: { select: publicUserSelect },
} satisfies Prisma.TicketInclude;

const STATUSES = Object.values(TicketStatus);

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- CREATE ----------

  create(userId: string, input: CreateTicketInput) {
    return this.prisma.ticket.create({
      data: { ...input, userId },
      include: ticketInclude,
    });
  }

  // ---------- READ ----------

  private findMany(where: Prisma.TicketWhereInput = {}) {
    return this.prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { waktuAju: 'desc' },
    });
  }

  findAll() {
    return this.findMany();
  }

  async findById(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: ticketInclude,
    });
    if (!ticket) throw new NotFoundException(`Tiket "${id}" tidak ditemukan`);
    return ticket;
  }

  findByStatus(status: TicketStatus) {
    return this.findMany({ status });
  }

  findByMonthYear(year: number, month: number) {
    return this.findMany({
      waktuAju: {
        gte: new Date(Date.UTC(year, month - 1, 1)),
        lt: new Date(Date.UTC(year, month, 1)),
      },
    });
  }

  findBySubmitter(userId: string, requester: AuthUser) {
    if (requester.role === 'mahasiswa' && requester.sub !== userId) {
      throw new ForbiddenException('Mahasiswa hanya dapat melihat tiket miliknya');
    }
    return this.findMany({ userId });
  }

  findByTechnician(technicianId: string, requester: AuthUser) {
    if (requester.role === 'teknisi' && requester.sub !== technicianId) {
      throw new ForbiddenException('Teknisi hanya dapat melihat tugas miliknya');
    }
    return this.findMany({ technicianId });
  }

  /**
   * Jumlah tiket total & per status, dikelompokkan per bulan (berdasarkan waktuAju).
   * Jika `year` diisi, hanya bulan pada tahun tersebut.
   */
  async countByMonth(year?: number) {
    const yearFilter =
      year === undefined
        ? Prisma.empty
        : Prisma.sql`WHERE EXTRACT(YEAR FROM "waktuAju") = ${year}`;

    const rows = await this.prisma.$queryRaw<
      {
        year: number;
        month: number;
        total: number;
        Menunggu: number;
        Diproses: number;
        Selesai: number;
        Tervalidasi: number;
      }[]
    >`
      SELECT
        EXTRACT(YEAR FROM "waktuAju")::int  AS "year",
        EXTRACT(MONTH FROM "waktuAju")::int AS "month",
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE "status" = 'Menunggu')::int    AS "Menunggu",
        COUNT(*) FILTER (WHERE "status" = 'Diproses')::int    AS "Diproses",
        COUNT(*) FILTER (WHERE "status" = 'Selesai')::int     AS "Selesai",
        COUNT(*) FILTER (WHERE "status" = 'Tervalidasi')::int AS "Tervalidasi"
      FROM "Ticket"
      ${yearFilter}
      GROUP BY 1, 2
      ORDER BY 1, 2
    `;

    const summary = { total: 0, Menunggu: 0, Diproses: 0, Selesai: 0, Tervalidasi: 0 };
    for (const row of rows) {
      summary.total += row.total;
      for (const status of STATUSES) summary[status] += row[status];
    }

    return { year: year ?? null, summary, monthly: rows };
  }

  // ---------- UPDATE ----------

  /** Admin menugaskan teknisi ke tiket. */
  async assignTechnician(id: string, technicianId: string) {
    const ticket = await this.findById(id);
    if (ticket.status === 'Selesai' || ticket.status === 'Tervalidasi') {
      throw new BadRequestException(
        `Tiket berstatus ${ticket.status} tidak dapat ditugaskan ulang`,
      );
    }

    const technician = await this.prisma.user.findUnique({
      where: { id: technicianId },
    });
    if (!technician || technician.role !== 'teknisi') {
      throw new BadRequestException(
        `User "${technicianId}" tidak ditemukan atau bukan teknisi`,
      );
    }

    return this.prisma.ticket.update({
      where: { id },
      data: { technicianId },
      include: ticketInclude,
    });
  }

  /** Teknisi menandai tiket yang ditugaskan kepadanya sebagai Selesai. */
  async updateStatusByTechnician(
    id: string,
    technician: AuthUser,
    input: TechnicianStatusInput,
  ) {
    if (input.status !== 'Selesai') {
      throw new BadRequestException('Teknisi hanya dapat mengubah status ke "Selesai"');
    }

    const ticket = await this.findById(id);
    if (ticket.technicianId !== technician.sub) {
      throw new ForbiddenException('Tiket ini tidak ditugaskan kepada Anda');
    }
    if (ticket.status !== 'Diproses') {
      throw new BadRequestException(
        `Hanya tiket berstatus Diproses yang dapat diselesaikan (status saat ini: ${ticket.status})`,
      );
    }

    return this.prisma.ticket.update({
      where: { id },
      data: {
        status: 'Selesai',
        catatanTeknisi: input.catatanTeknisi ?? ticket.catatanTeknisi,
        namaFileFotoPerbaikan:
          input.namaFileFotoPerbaikan ?? ticket.namaFileFotoPerbaikan,
        tanggalDokumentasi: new Date(),
      },
      include: ticketInclude,
    });
  }

  /**
   * Admin mengubah status:
   * - Diproses    : dari Menunggu (mulai dikerjakan, set waktuKlaim/claimedAt)
   *                 atau dari Selesai (validasi ditolak, opsional alasanPenolakan)
   * - Tervalidasi : dari Selesai
   */
  async updateStatusByAdmin(id: string, input: AdminStatusInput) {
    const ticket = await this.findById(id);

    if (input.status === 'Diproses') {
      if (!ticket.technicianId) {
        throw new BadRequestException(
          'Tugaskan teknisi terlebih dahulu sebelum mengubah status ke Diproses',
        );
      }
      if (ticket.status !== 'Menunggu' && ticket.status !== 'Selesai') {
        throw new BadRequestException(
          `Status ${ticket.status} tidak dapat diubah ke Diproses`,
        );
      }

      const isRejection = ticket.status === 'Selesai';
      return this.prisma.ticket.update({
        where: { id },
        data: {
          status: 'Diproses',
          waktuKlaim:
            input.claimedAt ?? (isRejection ? ticket.waktuKlaim : new Date()),
          ...(isRejection && { alasanPenolakan: input.alasanPenolakan ?? null }),
        },
        include: ticketInclude,
      });
    }

    if (input.status === 'Tervalidasi') {
      if (ticket.status !== 'Selesai') {
        throw new BadRequestException(
          `Hanya tiket berstatus Selesai yang dapat divalidasi (status saat ini: ${ticket.status})`,
        );
      }
      return this.prisma.ticket.update({
        where: { id },
        data: {
          status: 'Tervalidasi',
          alasanPenolakan: null,
          ...(input.claimedAt && { waktuKlaim: input.claimedAt }),
        },
        include: ticketInclude,
      });
    }

    throw new BadRequestException(
      'Admin hanya dapat mengubah status ke "Diproses" atau "Tervalidasi"',
    );
  }
}
