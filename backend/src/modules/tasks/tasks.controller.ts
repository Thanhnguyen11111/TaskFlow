import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { QueryTaskDto } from './dto/query-task.dto';
import { CreateSubtaskDto } from './dto/create-subtask.dto';
import { UpdateSubtaskDto } from './dto/update-subtask.dto';
import { AddTaskNoteDto, BulkTasksDto, BulkTaskStatusDto } from './dto/task-actions.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser('id') userId: string,
    @Body() createTaskDto: CreateTaskDto,
  ) {
    return this.tasksService.create(userId, createTaskDto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  findAll(
    @CurrentUser('id') userId: string,
    @Query() query: QueryTaskDto,
  ) {
    return this.tasksService.findAll(userId, query);
  }

  @Get('export')
  exportTasks(@CurrentUser('id') userId: string, @Query() query: QueryTaskDto) {
    return this.tasksService.exportTasks(userId, query);
  }

  @Get('notifications')
  notifications(@CurrentUser('id') userId: string) {
    return this.tasksService.notifications(userId);
  }

  @Patch('bulk/status')
  bulkStatus(@CurrentUser('id') userId: string, @Body() body: BulkTaskStatusDto) {
    return this.tasksService.bulkStatus(userId, body.ids, body.status, body.projectId);
  }

  @Post('bulk/delete')
  @HttpCode(HttpStatus.OK)
  bulkDelete(@CurrentUser('id') userId: string, @Body() body: BulkTasksDto) {
    return this.tasksService.bulkDelete(userId, body.ids, body.projectId);
  }

  @Get(':id/activity')
  getActivity(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.tasksService.getActivity(userId, id);
  }

  @Post(':id/notes')
  addNote(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() body: AddTaskNoteDto) {
    return this.tasksService.addNote(userId, id, body.message);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  findOne(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.tasksService.findOne(userId, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  update(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() updateTaskDto: UpdateTaskDto,
  ) {
    return this.tasksService.update(userId, id, updateTaskDto);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  updateStatus(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() updateStatusDto: UpdateTaskStatusDto,
  ) {
    return this.tasksService.updateStatus(userId, id, updateStatusDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    return this.tasksService.remove(userId, id);
  }

  @Post(':id/subtasks')
  @HttpCode(HttpStatus.CREATED)
  addSubtask(
    @CurrentUser('id') userId: string,
    @Param('id') taskId: string,
    @Body() createSubtaskDto: CreateSubtaskDto,
  ) {
    return this.tasksService.addSubtask(userId, taskId, createSubtaskDto);
  }

  @Patch(':id/subtasks/:subtaskId')
  @HttpCode(HttpStatus.OK)
  updateSubtask(
    @CurrentUser('id') userId: string,
    @Param('id') taskId: string,
    @Param('subtaskId') subtaskId: string,
    @Body() updateSubtaskDto: UpdateSubtaskDto,
  ) {
    return this.tasksService.updateSubtask(
      userId,
      taskId,
      subtaskId,
      updateSubtaskDto,
    );
  }

  @Delete(':id/subtasks/:subtaskId')
  @HttpCode(HttpStatus.OK)
  removeSubtask(
    @CurrentUser('id') userId: string,
    @Param('id') taskId: string,
    @Param('subtaskId') subtaskId: string,
  ) {
    return this.tasksService.removeSubtask(userId, taskId, subtaskId);
  }
}
