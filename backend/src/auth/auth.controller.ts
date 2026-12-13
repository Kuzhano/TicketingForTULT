import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public } from '../common/auth.decorators.js';
import type { AuthUser } from '../common/auth.decorators.js';
import { ensureObject, requiredString } from '../common/validation.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** POST /auth/login — body: { username, password } */
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() rawBody: unknown) {
    const body = ensureObject(rawBody);
    return this.authService.login(
      requiredString(body, 'username'),
      requiredString(body, 'password'),
    );
  }

  /** GET /auth/me — profil user dari token. */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.authService.me(user.sub);
  }
}
