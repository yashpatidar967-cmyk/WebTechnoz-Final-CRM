export type TaskPriority = 'High' | 'Medium' | 'Low';

export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export type TaskDeadlineBucket =
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'next_2_3'
  | 'next_4_7'
  | 'later';

export type TaskDeadlineFilter = 'all' | TaskDeadlineBucket;

export type TaskPriorityFilter = 'all' | TaskPriority;

export type TaskStatusFilter = 'active' | TaskStatus;

export type TaskReminderType = 'upcoming_1d' | 'due_today' | 'overdue';

export interface TaskResourceLink {
  id: string;
  url: string;
  label?: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  storageKey: string;
  uploadedAt: string;
  uploadedBy: string;
  previewable: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD in Asia/Kolkata
  priority: TaskPriority;
  status: TaskStatus;
  resourceLinks: TaskResourceLink[];
  attachments: TaskAttachment[];
  isPinned: boolean;
  sortOrder?: number;
  createdBy: string;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TaskFormPayload {
  title: string;
  description: string;
  dueDate: string;
  priority?: TaskPriority;
  resourceLinks: TaskResourceLink[];
  attachments: TaskAttachment[];
}

export interface TaskReorderUpdate {
  id: string;
  sortOrder: number;
  isPinned?: boolean;
}

export interface TaskReminder {
  id: string;
  taskId: string;
  taskTitle: string;
  dueDate: string;
  type: TaskReminderType;
  message: string;
  createdBy: string;
  ownerUid: string;
  isRead: boolean;
  isDismissed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSummaryCounts {
  overdue: number;
  today: number;
  tomorrow: number;
  next_2_3: number;
  next_4_7: number;
  later: number;
  totalActive: number;
  totalCompleted: number;
}

export interface TaskFilters {
  search: string;
  deadline: TaskDeadlineFilter;
  priority: TaskPriorityFilter;
  status: TaskStatusFilter;
}
