import { Controller, Get, Header, HttpCode, HttpStatus, Query } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(HttpStatus.OK)
  getStats(@CurrentUser('id') userId: string) {
    return this.dashboardService.getStats(userId);
  }

  @Get('analytics')
  @Header('Cache-Control', 'private, no-store')
  getAnalytics(@CurrentUser('id') userId: string, @Query('timeZone') timeZone?: string) {
    return this.dashboardService.getAnalytics(userId, timeZone);
  }
}
