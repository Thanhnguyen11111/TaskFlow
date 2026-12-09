import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { DashboardCache } from './dashboard-cache';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, DashboardCache],
  exports: [DashboardService],
})
export class DashboardModule {}
