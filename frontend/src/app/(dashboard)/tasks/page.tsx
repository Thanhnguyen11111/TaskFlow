'use client';

import React, { Suspense, useState } from 'react';
import { TasksView } from '../../../features/tasks/tasks-view';

export default function TasksPage() {
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);

  return (
    <Suspense fallback={<p role="status">Loading tasks…</p>}>
      <TasksView isCreateOpen={isCreateOpen} setIsCreateOpen={setIsCreateOpen} />
    </Suspense>
  );
}
