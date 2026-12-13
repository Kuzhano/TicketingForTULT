import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { TicketStatus } from '../../generated/prisma/index.js';
import { CurrentUser, Roles } from '../common/auth.decorators.js';
import type { AuthUser } from '../common/auth.decorators.js';
import {
  ensureObject,
  optionalDate,
  optionalString,
  parseIntInRange,
  requiredString,
} from '../common/validation.js';
import { TicketsService } from './tickets.service.js';

/** Terima status case-insensitive, mis. "menunggu" -> "Menunggu". */
function parseStatus(raw: unknown): TicketStatus {
  const status = Object.values(TicketStatus).find(
    (s) => typeof raw === 'string' && s.toLowerCase() === raw.toLowerCase(),
  );
  if (!status) {
    throw new BadRequestException(
      `Status tidak valid. Pilihan: ${Object.values(TicketStatus).join(', ')}`,
    );
  }
  return status;
}

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  /** POST /tickets — mahasiswa membuat tiket. */
  @Post()
  @Roles('mahasiswa')
  create(@CurrentUser() user: AuthUser, @Body() rawBody: unknown) {
    const body = ensureObject(rawBody);
    return this.ticketsService.create(user.sub, {
      judul: requiredString(body, 'judul'),
      lantai: requiredString(body, 'lantai'),
      ruangan: requiredString(body, 'ruangan'),
      deskripsi: requiredString(body, 'deskripsi'),
      namaFileBukti: optionalString(body, 'namaFileBukti'),
    });
  }

  /** GET /tickets — semua tiket. */
  @Get()
  findAll() {
    return this.ticketsService.findAll();
  }

  /** GET /tickets/stats/monthly?year=2026 — jumlah total & per status per bulan (admin). */
  @Get('stats/monthly')
  @Roles('admin')
  countByMonth(@Query('year') year?: string) {
    return this.ticketsService.countByMonth(
      year === undefined ? undefined : parseIntInRange(year, 'year', 1970, 9999),
    );
  }

  /** GET /tickets/status/menunggu | /tickets/status/selesai | ... */
  @Get('status/:status')
  findByStatus(@Param('status') status: string) {
    return this.ticketsService.findByStatus(parseStatus(status));
  }

  /** GET /tickets/period/:year/:month — tiket berdasarkan bulan & tahun waktuAju. */
  @Get('period/:year/:month')
  findByMonthYear(
    @Param('year') year: string,
    @Param('month') month: string,
  ) {
    return this.ticketsService.findByMonthYear(
      parseIntInRange(year, 'year', 1970, 9999),
      parseIntInRange(month, 'month', 1, 12),
    );
  }

  /** GET /tickets/submitter/:userId — tiket berdasarkan pelapor. */
  @Get('submitter/:userId')
  findBySubmitter(
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ticketsService.findBySubmitter(userId, user);
  }

  /** GET /tickets/technician/:technicianId — tiket berdasarkan teknisi. */
  @Get('technician/:technicianId')
  @Roles('admin', 'teknisi')
  findByTechnician(
    @Param('technicianId') technicianId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ticketsService.findByTechnician(technicianId, user);
  }

  /** GET /tickets/:id — detail tiket. */
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.ticketsService.findById(id);
  }

  /** PATCH /tickets/:id/assign — body: { technicianId } (admin). */
  @Patch(':id/assign')
  @Roles('admin')
  assign(@Param('id') id: string, @Body() rawBody: unknown) {
    const body = ensureObject(rawBody);
    return this.ticketsService.assignTechnician(
      id,
      requiredString(body, 'technicianId'),
    );
  }

  /**
   * PATCH /tickets/:id/technician-status (teknisi)
   * body: { status: "Selesai", catatanTeknisi?, namaFileFotoPerbaikan? }
   */
  @Patch(':id/technician-status')
  @Roles('teknisi')
  updateStatusByTechnician(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() rawBody: unknown,
  ) {
    const body = ensureObject(rawBody);
    return this.ticketsService.updateStatusByTechnician(id, user, {
      status: parseStatus(body.status),
      catatanTeknisi: optionalString(body, 'catatanTeknisi'),
      namaFileFotoPerbaikan: optionalString(body, 'namaFileFotoPerbaikan'),
    });
  }

  /**
   * PATCH /tickets/:id/admin-status (admin)
   * body: { status: "Diproses" | "Tervalidasi", claimedAt?, alasanPenolakan? }
   */
  @Patch(':id/admin-status')
  @Roles('admin')
  updateStatusByAdmin(@Param('id') id: string, @Body() rawBody: unknown) {
    const body = ensureObject(rawBody);
    return this.ticketsService.updateStatusByAdmin(id, {
      status: parseStatus(body.status),
      claimedAt: optionalDate(body, 'claimedAt'),
      alasanPenolakan: optionalString(body, 'alasanPenolakan'),
    });
  }
}
