const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { randomUUID } = require('node:crypto');

const prisma = new PrismaClient();
const password = 'TaskFlowDemo!2026';
const id = (number) => `e9407578-0a52-405f-ad13-${String(number).padStart(12, '0')}`;
const workspace = { id: id(1), name: 'TaskFlow Demo Studio' };
const accounts = {
  owner: { id: id(2), name: 'Alex Morgan', email: 'demo.owner@taskflow.test', role: 'OWNER' },
  member: { id: id(3), name: 'Sam Nguyen', email: 'demo.member@taskflow.test', role: 'MEMBER' },
};
const projects = {
  launch: {
    id: id(10),
    name: 'Product Launch',
    description: 'Prepare, review, and publish the next TaskFlow release.',
  },
  support: {
    id: id(11),
    name: 'Customer Support',
    description: 'Triage incoming requests and improve the self-service help center.',
  },
};

const tasks = [
  {
    number: 101, project: 'launch', assignee: 'member', status: 'TODO', priority: 'HIGH', dueInHours: 4,
    title: 'Review the release checklist',
    description: 'Confirm the launch steps and flag anything still blocking the release.',
    checklist: [
      { title: 'Confirm the release owner', isCompleted: true },
      { title: 'Check the rollback instructions' },
      { title: 'Review the release notes' },
    ],
    comment: 'The first draft is ready. Please double-check the rollback instructions before the release.',
  },
  {
    number: 102, project: 'launch', assignee: 'owner', status: 'IN_PROGRESS', priority: 'MEDIUM', dueInHours: 50,
    title: 'Polish the landing page',
    description: 'Check mobile spacing and update the product screenshots.',
  },
  {
    number: 103, project: 'launch', assignee: 'member', status: 'DONE', priority: 'MEDIUM', dueInHours: -24,
    title: 'Publish the release brief',
  },
  {
    number: 104, project: 'launch', status: 'TODO', priority: 'LOW', dueInHours: 96,
    title: 'Plan a launch retrospective',
  },
  {
    number: 105, project: 'support', assignee: 'member', status: 'IN_PROGRESS', priority: 'HIGH', dueInHours: -3,
    title: 'Triage overnight requests',
    description: 'Reply to urgent tickets and group recurring issues.',
  },
  {
    number: 106, project: 'support', assignee: 'member', status: 'TODO', priority: 'MEDIUM', dueInHours: 28,
    title: 'Update the help center FAQ',
  },
  {
    number: 107, project: 'support', assignee: 'owner', status: 'DONE', priority: 'LOW', dueInHours: -24,
    title: 'Summarize last week’s feedback',
  },
  {
    number: 108, project: 'support', assignee: 'member', status: 'TODO', priority: 'MEDIUM', dueInHours: 144,
    title: 'Review the support inbox',
    recurrence: 'WEEKLY',
  },
  {
    number: 109, author: 'owner', status: 'TODO', priority: 'MEDIUM', dueInHours: 10,
    title: 'Plan my priorities for tomorrow',
  },
  {
    number: 110, author: 'member', status: 'DONE', priority: 'LOW',
    title: 'Capture my demo feedback',
  },
];

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seed is available only for development databases.');
  }

  const users = await Promise.all(Object.entries(accounts).map(async ([key, { role, ...account }]) => ({
    key, role, account: { ...account, password: await bcrypt.hash(password, 10) },
  })));
  const now = Date.now();
  const hoursFromNow = (hours) => new Date(now + hours * 3_600_000);

  await prisma.$transaction(async (db) => {
    const memberships = {};
    for (const { account } of users) {
      const existing = await db.user.findUnique({ where: { email: account.email }, select: { id: true } });
      if (existing && existing.id !== account.id) {
        throw new Error(`${account.email} already belongs to an account outside the demo seed.`);
      }
      await db.user.upsert({ where: { id: account.id }, create: account, update: {} });
    }

    await db.workspace.upsert({ where: { id: workspace.id }, create: workspace, update: {} });

    for (const { key, role, account } of users) {
      const identity = { workspaceId: workspace.id, userId: account.id };
      const membership = await db.workspaceMember.upsert({
        where: { workspaceId_userId: identity },
        create: { ...identity, role },
        update: {},
        select: { id: true },
      });
      memberships[key] = membership.id;
    }

    for (const project of Object.values(projects)) {
      await db.project.upsert({
        where: { id: project.id },
        create: { ...project, workspaceId: workspace.id },
        update: {},
      });
    }

    for (const task of tasks) {
      const taskId = id(task.number);
      const activity = [];
      if (task.status === 'DONE') {
        activity.push({
          kind: 'STATUS', value: 'DONE', message: 'Moved from In Progress to Done', createdAt: hoursFromNow(-18),
        });
      }
      if (task.comment) {
        activity.push({ kind: 'NOTE', authorId: accounts.owner.id, message: task.comment });
      }
      const notifications = task.comment && task.assignee ? ['ASSIGNMENT', 'COMMENT'].map((kind) => ({
        kind, actorId: accounts.owner.id, recipientId: accounts[task.assignee].id,
      })) : [];

      await db.task.upsert({
        where: { id: taskId },
        update: {},
        create: {
          id: taskId,
          userId: accounts[task.author ?? 'owner'].id,
          projectId: projects[task.project]?.id,
          assigneeId: memberships[task.assignee],
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          createdAt: task.status === 'DONE' ? hoursFromNow(-48) : undefined,
          dueDate: task.dueInHours === undefined ? null : hoursFromNow(task.dueInHours),
          recurrence: task.recurrence,
          subtasks: { create: (task.checklist ?? []).map((step, position) => ({ ...step, position })) },
          activity: { create: activity },
          notifications: { create: notifications },
        },
      });
    }

    for (const { account } of users) {
      const revision = randomUUID();
      await db.dashboardRevision.upsert({
        where: { userId: account.id }, create: { userId: account.id, revision }, update: { revision },
      });
    }
  });

  console.log(`Demo ready: ${workspace.name}, 2 projects and ${tasks.length} sample tasks.`);
  console.log(`Owner: ${accounts.owner.email}`);
  console.log(`Member: ${accounts.member.email}`);
  console.log(`Initial password for both accounts: ${password}`);
}

seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
