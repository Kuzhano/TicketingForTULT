import { Controller, Get, Param } from '@nestjs/common';
import { Roles } from '../common/auth.decorators.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  
  /** GET /users/technicians — daftar user dengan role teknisi (admin). */
  @Get('technicians')
  @Roles('admin')
  findTechnicians() {
    return this.usersService.findTechnicians();
  }

  /** GET /users/:id — detail user (tanpa password). */
  @Get(':id')
  findById(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
