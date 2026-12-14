'use client';

import { Suspense, use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { TasksView } from '../../../../../../features/tasks/tasks-view';
import { getErrorMessage } from '../../../../../../lib/api-client';
import { workspaceService } from '../../../../../../services/workspace.service';
import { ProjectDetail } from '../../../../../../types';

export default function ProjectPage({ params }: { params: Promise<{ workspaceId: string; projectId: string }> }) {
  const ids = use(params);
  return <ProjectPanel key={`${ids.workspaceId}/${ids.projectId}`} {...ids} />;
}

function ProjectPanel({ workspaceId, projectId }: { workspaceId: string; projectId: string }) {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const request = useRef(0);

  const refreshProject = useCallback(() => {
    const current = ++request.current;
    workspaceService.getProject(workspaceId, projectId).then((detail) => {
      if (current !== request.current) return;
      setProject(detail);
      setError('');
    }).catch((failure) => {
      if (current === request.current) setError(getErrorMessage(failure));
    });
  }, [workspaceId, projectId]);

  useEffect(() => {
    refreshProject();
    return () => { request.current++; };
  }, [refreshProject]);

  return (
    <div className="space-y-5">
      <Link href={`/workspaces/${workspaceId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-3)] hover:text-[var(--ink)]">
        <ArrowLeft className="h-4 w-4" /> {project?.workspace.name ?? 'Workspace'}
      </Link>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {!error && project?.id !== projectId && <p role="status" className="text-sm text-[var(--ink-3)]">Loading project…</p>}
      {project?.id === projectId && (
        <Suspense fallback={<p role="status">Loading tasks…</p>}>
          <TasksView key={project.id} project={project} refreshProject={refreshProject}
            isCreateOpen={isCreateOpen} setIsCreateOpen={setIsCreateOpen} />
        </Suspense>
      )}
    </div>
  );
}
