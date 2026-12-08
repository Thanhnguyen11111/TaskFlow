import { Task } from '../../types';
import { localDateKey } from '../../lib/task-dates';

export function downloadTasks(tasks: Task[], format: 'csv' | 'json') {
  const records = tasks.map(({ id, title, description, status, priority, dueDate, recurrence, tags, subtasks, createdAt, updatedAt }) => ({
    id, title, description, status, priority, dueDate, recurrence: recurrence ?? null,
    tags: (tags ?? []).map(({ name, color }) => ({ name, color })),
    subtasks: (subtasks ?? []).map(({ title, isCompleted }) => ({ title, isCompleted })),
    createdAt, updatedAt,
  }));

  const csvCell = (value: string | null) => {
    const text = value ?? '';
    const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csvRows = () => [
    'id,title,description,status,priority,dueDate,recurrence,tags,subtasks,createdAt,updatedAt',
    ...records.map(({ id, title, description, status, priority, dueDate, recurrence, tags, subtasks, createdAt, updatedAt }) =>
      [id, title, description, status, priority, dueDate, recurrence, JSON.stringify(tags), JSON.stringify(subtasks), createdAt, updatedAt]
        .map(csvCell).join(','),
    ),
  ].join('\r\n');

  const text = format === 'csv' ? `\uFEFF${csvRows()}` : JSON.stringify(records, null, 2);
  const blob = new Blob([text], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `taskflow-${localDateKey(new Date())}.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
