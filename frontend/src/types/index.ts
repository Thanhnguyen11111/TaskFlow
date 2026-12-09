export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskRecurrence = 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface TaskActivity {
  id: string;
  kind: 'STATUS' | 'PRIORITY' | 'SUBTASK' | 'NOTE';
  message: string;
  createdAt: string;
  author?: Pick<User, 'id' | 'name'> | null;
}

export interface TaskNotification {
  id: string;
  kind: 'ASSIGNMENT' | 'COMMENT' | 'DEADLINE';
  readAt: string | null;
  createdAt: string;
  actor: Pick<User, 'name'> | null;
  task: {
    id: string;
    title: string;
    dueDate: string | null;
    project: { id: string; name: string; workspaceId: string } | null;
  };
}

export interface NotificationPage {
  items: TaskNotification[];
  unread: number;
  page: number;
  totalPages: number;
}

export interface ProgressCounts {
  todo: number;
  inProgress: number;
  done: number;
  total: number;
  completionRate: number;
}

export interface ProjectProgressData {
  members: (ProgressCounts & { id: string; name: string })[];
  unassigned: ProgressCounts;
}

export interface DashboardAnalytics {
  priorities: { priority: TaskPriority; count: number }[];
  tags: { id: string; name: string; color: string; count: number }[];
  completions: { date: string; count: number }[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export type WorkspaceRole = 'OWNER' | 'MEMBER';

export interface WorkspaceMember {
  id: string;
  role: WorkspaceRole;
  user: Pick<User, 'id' | 'name' | 'email'>;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
  _count: { members: number; projects: number };
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
}

export interface WorkspaceDetail {
  id: string;
  name: string;
  role: WorkspaceRole;
  members: WorkspaceMember[];
  projects: (ProjectSummary & { _count: { tasks: number } })[];
}

export interface ProjectDetail extends ProjectSummary {
  workspace: { id: string; name: string; members: WorkspaceMember[] };
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  userId?: string;
  workspaceId?: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: { tasks: number };
}

export interface Subtask {
  id: string;
  title: string;
  isCompleted: boolean;
  position: number;
  taskId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  recurrence?: TaskRecurrence | null;
  userId: string;
  projectId?: string | null;
  assigneeId?: string | null;
  assignee?: { id: string; user: Pick<User, 'id' | 'name'> } | null;
  tags?: Tag[];
  subtasks?: Subtask[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface TaskListResponse {
  data: Task[];
  meta: PaginationMeta;
}

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
}

export interface QueryTaskParams {
  projectId?: string;
  assignedToMe?: 'true';
  page?: number;
  limit?: number;
  search?: string;
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  tagId?: string;
  dueFrom?: string;
  dueBefore?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'title' | 'priority' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateTaskInput {
  projectId?: string;
  assigneeId?: string | null;
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  recurrence?: TaskRecurrence | null;
  recurrenceTimeZone?: string;
  tagIds?: string[];
  subtaskTitles?: string[];
}

export interface UpdateTaskInput {
  assigneeId?: string | null;
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  recurrence?: TaskRecurrence | null;
  recurrenceTimeZone?: string;
  subtaskTitles?: string[];
  tagIds?: string[];
}
