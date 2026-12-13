import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/auth.decorators.js';
import type { AuthUser } from '../common/auth.decorators.js';
import {
  ensureObject,
  optionalString,
  parseIntInRange,
  requiredString,
} from '../common/validation.js';
import { TicketsService } from './tickets.service.js';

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
}
