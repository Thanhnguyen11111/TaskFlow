# TaskFlow – Manual Testing Plan & QA Documentation

This document serves as the comprehensive Quality Assurance (QA) and Software Testing portfolio piece for **TaskFlow**. It includes test cases covering functional, negative, boundary, security, and edge-case scenarios, along with a standard bug reporting template and sample bug reports.

---

## 1. Test Suite Summary

| Module | Test Cases Count | Types Covered |
|---|---|---|
| **Authentication & Authorization** | 8 | Positive, Negative, Boundary, Security Isolation |
| **Task Management (CRUD)** | 9 | Positive, Negative, Validation, Boundary |
| **Search, Filter & Sorting** | 6 | Positive, Boundary, Query combination |
| **Pagination** | 1 | Page navigation and boundaries |
| **Dashboard Statistics** | 4 | Aggregation, Calculation accuracy |
| **Calendar and productivity** | 29 | Calendar, Settings, Notifications, Activity, Bulk actions and export, Recurrence, Analytics, Focus |
| **Workspaces, projects, and assignment** | 6 | Membership, Email invitations, Project isolation, Revoked access, Member progress |

---

## 2. Test Cases Specification

### 2.1 Authentication & Security (AUTH)

| Test ID | Title | Preconditions | Steps to Reproduce | Expected Result | Severity | Type |
|---|---|---|---|---|---|---|
| **AUTH-01** | Successful Registration | Database running, unique email | 1. Enter Name: "Alex Morgan"<br>2. Email: "alex@test.com"<br>3. Password: "password123"<br>4. Submit | HTTP 201 Created. The API sets access and refresh cookies, and the browser opens `/dashboard`. | Critical | Positive |
| **AUTH-02** | Registration with Duplicate Email | "alex@test.com" already exists | 1. Fill registration form with "alex@test.com"<br>2. Submit | HTTP 409 Conflict. Message: "An account with this email already exists". Form displays toast error. | High | Negative |
| **AUTH-03** | Registration Password Boundary (< 6 chars) | None | 1. Enter Password: "12345" (5 chars)<br>2. Submit | Frontend validation prevents submission. Backend returns HTTP 400 Bad Request if bypassed. | Medium | Boundary |
| **AUTH-04** | Registration Invalid Email Format | None | 1. Enter Email: "not-an-email"<br>2. Submit | "Please enter a valid email address" displayed. Submission blocked. | Medium | Negative |
| **AUTH-05** | Successful Login | Registered user exists | 1. Enter valid email and password<br>2. Click "Sign In" | HTTP 200 OK. The API sets HTTP-only cookies and the browser opens `/dashboard`. | Critical | Positive |
| **AUTH-06** | Login with Incorrect Password | Registered user exists | 1. Enter valid email and wrong password<br>2. Click "Sign In" | HTTP 401 Unauthorized. Message: "Invalid email or password". No token issued. | High | Negative |
| **AUTH-07** | Protected Route Access Without Token | Use a signed-out browser or an empty API cookie jar | 1. Open `/dashboard` in the browser.<br>2. Call `GET /api/tasks` without cookies or an authorization header. | Browser redirects to `/login` and the API request returns HTTP 401. | Critical | Security |
| **AUTH-08** | Multi-Tenant Data Isolation Check | User A and User B exist; User A has Task #1 | 1. User B logs in<br>2. User B executes `GET /api/tasks/:id` with User A's task ID | API returns HTTP 404 Not Found. User B cannot read or alter User A's task. | Critical | Security |

---

### 2.2 Task Management CRUD (TASK)

| Test ID | Title | Preconditions | Steps to Reproduce | Expected Result | Severity | Type |
|---|---|---|---|---|---|---|
| **TASK-01** | Create Task with All Fields | User logged in | 1. Open "New Task" modal<br>2. Title: "Build API", Priority: "HIGH", Status: "TODO", DueDate: "2026-12-01"<br>3. Submit | Task created in DB, appears in task list, toast notification appears. | High | Positive |
| **TASK-02** | Create Task with Minimal Fields | User logged in | 1. Enter Title: "Quick task" only<br>2. Submit | Task created with default status `TODO` and priority `MEDIUM`. | High | Positive |
| **TASK-03** | Create Task Empty Title Boundary | User logged in | 1. Leave title empty<br>2. Submit | Form validation blocks submit: "Task title is required". | High | Boundary |
| **TASK-04** | Title Max Length Boundary (255 chars) | User logged in | 1. Enter 256 characters for title<br>2. Submit | Form shows "Title cannot exceed 255 characters". | Medium | Boundary |
| **TASK-05** | Quick Status Transition | Task exists with status `TODO` | 1. Select "IN_PROGRESS" from the status dropdown on task card | Status updates immediately in DB and UI to "In Progress" with amber badge. | Medium | Positive |
| **TASK-06** | Edit Task Details | Existing task | 1. Click Edit icon on task<br>2. Modify title and priority<br>3. Save changes | Task updated in DB and reflected in list immediately. | High | Positive |
| **TASK-07** | Delete Task Confirmation Dialog | Existing task | 1. Click Delete (trash icon)<br>2. Modal asks for confirmation<br>3. Click "Cancel" | Task is NOT deleted. Modal closes. | Medium | Negative |
| **TASK-08** | Delete Task Confirmed | Existing task | 1. Click Delete<br>2. Click "Delete Task" in dialog | Task deleted from MySQL database and removed from list. | High | Positive |
| **TASK-09** | View Task Details Modal | Existing task | 1. Click on task card or Eye icon | Modal displays title, full description, status, priority, due date, created date. | Medium | Positive |

---

### 2.3 Search, Filter, Sort & Pagination (FILTER)

| Test ID | Title | Preconditions | Steps to Reproduce | Expected Result | Severity | Type |
|---|---|---|---|---|---|---|
| **FLTR-01** | Search Tasks by Title Keyword | Tasks exist with "Database", "UI", "Testing" | 1. Type "Database" in search input | Only tasks with "Database" in title are returned. Page resets to 1. | High | Positive |
| **FLTR-02** | Filter by Status | Mixed status tasks exist | 1. Select "Done" from Status filter dropdown | Only completed tasks are displayed. | High | Positive |
| **FLTR-03** | Filter by Priority | Mixed priority tasks exist | 1. Select "High" from Priority dropdown | Only high priority tasks are displayed. | High | Positive |
| **FLTR-04** | Sort by Due Date (Earliest) | Tasks with various due dates | 1. Select "Due Date (Earliest)" in sort dropdown | Tasks ordered chronologically by `dueDate ASC`. | Medium | Positive |
| **FLTR-05** | Combined Filters | Multiple tasks | 1. Status: "TODO" + Priority: "HIGH" + Search: "API" | Intersection query applied at MySQL database level. | High | Positive |
| **FLTR-06** | Reset Filters | Active filters applied | 1. Click "Reset" button | All filters cleared, returns to default paginated list. | Medium | Positive |
| **PAGN-01** | Pagination Navigation | > 8 tasks exist | 1. Click "Next" button<br>2. Click "Previous" button | Page 2 tasks loaded; Next/Previous states disable when on boundary page. | High | Boundary |

---

### 2.4 Dashboard Statistics (DASH)

| Test ID | Title | Preconditions | Steps to Reproduce | Expected Result | Severity | Type |
|---|---|---|---|---|---|---|
| **DASH-01** | Correct Aggregations | 10 tasks (4 Done, 3 In Progress, 3 Todo, 2 Overdue) | 1. Navigate to `/dashboard` | Stat cards display exact counts: Total=10, Completed=4, In Progress=3, Todo=3, Overdue=2. | High | Positive |
| **DASH-02** | Completion Rate Calculation | 4 Done out of 10 Total | 1. Verify Completion Rate card | Shows 40% with matching progress bar width. | Medium | Calculation |
| **DASH-03** | Zero Tasks Calculation | New user with 0 tasks | 1. User registers and visits dashboard | Completion Rate shows 0%. | Medium | Boundary |
| **DASH-04** | Overdue Alert Banner Display | User has 1 or more overdue tasks | 1. Set task due date in the past with status != DONE | Prominent red alert banner displays overdue task count. | Medium | Positive |

---

## 3. Workspace Feature Test Cases

### Test setup

1. Start MySQL, the API, and the frontend using the [clean setup instructions](../README.md#run-locally-from-scratch).
2. Register a disposable test account. For two-account checks, use a second browser profile or a separate API cookie jar for account B. Run exact-count checks with a fresh account or reset its fixtures before testing.
3. To make API requests, use `http://localhost:5000/api` as the base URL. Send `POST /auth/login` with `{"email":"<test email>","password":"<test password>"}` and keep the resulting cookies in the same client. For browser checks, sign in at [localhost:3000](http://localhost:3000).
4. Record each case ID, Pass or Fail, the browser and time zone, and any relevant output. Use an ISO timestamp with a time zone for API fixtures. Dates shown in the calendar and analytics use the browser's local calendar days.

### 3.1 Calendar View

| ID | Steps | Expected result |
|---|---|---|
| **CAL-01** | Open **My Tasks → Calendar**. Pick an empty day, verify **Due Date**, enter a title, and create the task. | The form has the selected date filled in. After saving, the task appears in that day's cell and opens its details when selected. |
| **CAL-02** | Create one task in this month, one in the next month, and one without a due date. Use **Next month**, **Previous month**, and **Today**. | Each dated task appears in the correct month. The undated task is absent from the calendar and remains visible in List. **Today** returns to the current month. |
| **CAL-03** | Use a browser in a non-UTC time zone. Seed tasks via the API just before and at local midnight on the first day of a month. Open the two adjacent months and apply a priority filter. | Each task appears once, on its local date. The task at midnight appears in the new month. The same priority filter applies to the calendar results. |
| **CAL-04** | Drag a task to another day, including a visible day in the next or previous month. Reload and check that date again. Repeat on a touch device. | The drop cell is highlighted while dragging. The task moves to the new date and keeps its local deadline time. The calendar opens the destination month when it changes. The new date persists after reload. |
| **CAL-05** | Drop a task on its current date, then drag outside the calendar or press Escape to cancel. Block the task update request and try a move to a different day. Finally, click a task without dragging. | Dropping on the same date or cancelling leaves the task in place. A failed update reports an error and keeps the original date. A regular click opens the details. |

### 3.2 Settings and Tag Management

| ID | Steps | Expected result |
|---|---|---|
| **SET-01** | Open **Settings**. Change the display name, select **Save name**, then reload. | The navbar and profile show the new name after saving and after reload. Email stays the same. |
| **SET-02** | Try changing the password with an incorrect current password, then submit matching new passwords with the correct current password. Try signing in with both passwords. | The incorrect current password produces an error. A successful change signs the browser out. The old password fails and the new one works. |
| **SET-03** | Attach the same tag to two tasks. Edit its name and color in Settings, reload, and verify the usage count and task badges. Delete the tag and confirm. | Settings show a usage count of two and the saved name and color. Deleting the tag removes its badges from both tasks. Both tasks remain available. |

### 3.3 Deadline Notifications

| ID | Steps | Expected result |
|---|---|---|
| **NOTIF-01** | In a fresh account, create unfinished tasks due one hour ago, two hours ahead, and 25 hours ahead. Add a completed task due two hours ahead and an undated task. For precise times, use `POST /tasks` with ISO timestamps in `dueDate`. | The bell counts two tasks. The dropdown shows one overdue and one due within 24 hours. The completed, undated, and 25-hour tasks are excluded. |
| **NOTIF-02** | From Dashboard, open the bell and choose a task that is on a later List page or excluded by a List filter. | The app opens `/tasks?task=<id>` and displays the matching task details. |
| **NOTIF-03** | Move a visible alert task to **Done**, then reopen the bell. Check the narrow mobile layout at about 375 px wide. | The completed task is removed and the count updates after the save. The dropdown stays within the viewport and still opens the remaining task. |
| **NOTIF-04** | As account A, assign a project task to B and add a comment. As B, open the bell, then open the comment alert. | B receives an assignment alert and a comment alert. The link opens the matching project and task details. The opened alert is marked read. |
| **NOTIF-05** | Toggle an alert from unread to read and back, then reload. Select **Mark all as read**. | The unread badge follows the saved state across reloads. Marking all as read leaves the alerts visible with no unread count. |
| **NOTIF-06** | Create a project task assigned to B with a due time two hours ahead. Refresh B's inbox repeatedly, then move the deadline beyond 24 hours and bring it back. | Only one reminder exists for the current deadline. Moving the deadline beyond 24 hours removes the old reminder. Re-entering the window creates a fresh reminder. |

### 3.4 Activity and Notes

| ID | Steps | Expected result |
|---|---|---|
| **ACT-01** | Change one task's status and priority, then mark an unfinished checklist item complete. Reopen the task. | The timeline shows a dated entry for each change with the latest first. Repeating a status update with the same value creates no additional status entry. |
| **ACT-02** | Try adding a whitespace-only note, then add a multiline note containing accented characters. Reload and reopen the task. | The form blocks the blank note. The valid note displays with its timestamp, line breaks, and characters after reload. |
| **ACT-03** | Using account B, call `GET /tasks/<A-task-id>/activity` and `POST /tasks/<A-task-id>/notes` with `{"message":"QA note"}`, using a fixture owned by account A. | Both requests return HTTP 404. Account A's timeline has no new note. |

### 3.5 Bulk Actions and Export

| ID | Steps | Expected result |
|---|---|---|
| **BULK-01** | In List, select two visible tasks and change their status. Select them again, open **Delete selected**, cancel, then repeat and confirm. | Only the selected tasks change status. Cancel keeps both tasks. Confirm removes both from the list. |
| **BULK-02** | Create at least nine tasks that match one filter and a task that does not. Include a matching title with accented characters, a comma, and quotation marks. Select one row and export both CSV and JSON. | Each file includes every matching task across pages, regardless of selection. JSON parses as an array. The CSV opens with the correct columns and preserves the title as one cell. |
| **BULK-03** | With account A's cookie jar, send `PATCH /tasks/bulk/status` using `{"ids":["<A-task-id>","<B-task-id>"],"status":"DONE"}`. Send the same IDs to `POST /tasks/bulk/delete` without the status field. | Both requests return HTTP 404. Neither task changes or disappears. |

### 3.6 Recurring Tasks

| ID | Steps | Expected result |
|---|---|---|
| **REC-01** | Create two tasks with explicit dates, one Daily and one Weekly. Include tags and a completed checklist item. Move each to **Done**. | Each original stays Done and produces one new To Do task, due one or seven days after its original date. The new task keeps its tags and checklist titles. Checklist items start unchecked. |
| **REC-02** | Create a Monthly task due January 31 in a non-leap year, such as 2027. Complete it, then complete the February occurrence. | The next two local due dates are February 28 and March 31. The original day of the month is used again when available. |
| **REC-03** | Mark a repeating task Done. Reopen the original by moving it to To Do, then complete it again. To test simultaneous requests, send two identical `PATCH /tasks/<id>/status` requests with `{"status":"DONE"}` for a separate unfinished recurring task. | Each original produces exactly one next occurrence, including when both completion requests are sent together. |

### 3.7 Dashboard Analytics

| ID | Steps | Expected result |
|---|---|---|
| **ANA-01** | In a fresh account, create two High tasks and one Low task. Apply one shared tag to both High tasks and a second tag to just one of them. Open Dashboard. | Priority shows High 2, Medium 0, and Low 1. The shared tag shows 2 and the other tag shows 1. |
| **ANA-02** | Complete two non-recurring tasks today. Move one back to To Do and complete it again today. Reopen Dashboard. | The completion chart shows seven local dates including today. Today's bar counts two distinct completed tasks, and days without recorded completions show zero. |
| **ANA-03** | Open Dashboard with a fresh account. Compare with an account holding existing tasks that were already Done before activity tracking. | The fresh account shows zero priority counts, an empty tag chart, and seven days at zero. Previously completed tasks contribute to overall stats and appear in the trend only if they have a recorded completion event within the seven-day window. |

### 3.8 Focus Timer

| ID | Steps | Expected result |
|---|---|---|
| **FOCUS-01** | Open any task and select **Start Focus**. Navigate to Dashboard, then reload the same tab. | A timer in the corner shows the task title. It starts at 25 minutes and preserves the same running session across navigation and reload. |
| **FOCUS-02** | Let an active timer run for a few seconds, select **Pause**, wait, then select **Resume**. Stop it with the close button and reload. | The displayed time stays fixed while paused and continues from that value after resuming. Stopping removes the timer, including after reload. |
| **FOCUS-03** | Run a full focus session and break in the same tab. Allow scheduled timers to run, or advance browser time with a browser automation clock. | After 25 minutes of active focus, the timer switches to a 5-minute break. When the break ends, the timer disappears. |

### 3.9 Workspaces, Projects and Assignment

| ID | Steps | Expected result |
|---|---|---|
| **TEAM-01** | As account A, create a personal task. Create a workspace and two projects, then create a different task in each project. Open both project lists and **My Tasks**. | The original personal task remains in **My Tasks**. Every project lists only its own task, and the personal dashboard counts only the personal task. |
| **TEAM-02** | Configure a test SMTP inbox. As the Owner, enter account B's email and select **Send invitation**. In the inbox, open the link while signed in as C and try to join. Select **Use another account**, sign in as B, and select **Join workspace**. | The inbox receives one message for B. C cannot join. B can join as a Member and see the workspace's projects. Project creation and membership controls are available to the Owner. |
| **TEAM-03** | In a project, assign one task to B and leave one unassigned. Sign in as B and select **Assigned to me**. Check List, Board, and Calendar, with due dates set for both tasks. | Only the task assigned to B is shown while the filter is on. The assignee appears in the task details. The API rejects assignments to members of other workspaces. |
| **TEAM-04** | As B, create a project task and assign it to yourself. As the Owner, remove B and open the task. As B, try to open the project and the task using their saved IDs. | The task stays in the project and becomes unassigned. B cannot read or edit project tasks, including the task B created. |
| **TEAM-05** | Assign three tasks in one project to B, with one task in each status. Leave another task unassigned. Assign an extra task to B in a second project. Complete the first project's In Progress task and check **Member progress** again. | The first project starts at 1 To Do, 1 In Progress, 1 Done, 3 assigned, and 33% for B. It then shows 2 Done and 67%. The unassigned task has its own row. The task from the second project does not affect these counts. |
| **TEAM-06** | Use a test SMTP server that rejects one invite. Select **Send invitation** for an address with no TaskFlow account. Copy the fallback link, open it in a signed-out browser, and use **Create an account** with the invited email. | The owner sees the delivery error and can copy a valid link. After registration, the browser returns to the invitation and can join with the invited email. |

### 3.10 Background Task Emails

Start Redis and connect a local SMTP test inbox using the [background email setup](../README.md#run-background-task-emails). Use accounts you control. For precise reminder timing, use an ISO 8601 `dueDate` in the API request.

| ID | Steps | Expected result |
|---|---|---|
| **MAIL-01** | As the Owner, assign a project task to the Member. Open the email link while signed in as the Member. | The Member receives one assignment email. Its link opens the task in the project. |
| **MAIL-02** | Create a personal task whose deadline is 24 hours and 30 seconds away. | One reminder goes to the task owner at the 24-hour threshold. |
| **MAIL-03** | Create two assigned project tasks with deadlines just beyond the 24-hour window. Complete the first and reassign the second before the threshold. | The inbox receives no reminder for the completed task. The second task's reminder goes only to the new assignee. |
| **MAIL-04** | Stop local Redis, create a task due in one hour and restart Redis. | The task saves while Redis is offline. One reminder arrives after the worker reconnects. |

### 3.11 Live Task Updates and Workspace Audit

Use two browser profiles with the workspace Owner and Member signed in. Run `npm run prisma:push` in `backend/` for the latest schema.

| ID | Steps | Expected result |
|---|---|---|
| **LIVE-01** | Open a project in both profiles. In one profile, create a task, move it on the Board, and change its deadline on Calendar. | The other profile updates the active view and member progress without a page reload. |
| **LIVE-02** | Open the same task in both profiles. Add a comment and complete a checklist step in one profile, then delete the task. | The other profile sees the new comment and checklist state. The open detail closes when the task is deleted. |
| **LIVE-03** | Disconnect the Member's browser briefly while the Owner edits a task. Reconnect, then remove the Member from the workspace. | The Member sees the latest changes after reconnecting. Removal closes the live workspace connection and returns the Member to Workspaces. |
| **AUDIT-01** | As Owner, change a task's status and assignee, then delete it and open **Audit log** from the workspace page. | Entries show the actor, time and changed values. The deletion entry still shows the task title. |
| **AUDIT-02** | As Member or an unrelated user, try to open the workspace audit URL directly. Create a personal task as the Owner. | Only the Owner can read the workspace audit. The personal task has no workspace audit entry. |

### 3.12 Dashboard Cache and AI Task Assistant

Use the [Dashboard cache setup](../README.md#enable-dashboard-caching) and [AI Task Assistant setup](../README.md#enable-ai-task-assistant). Use sample task descriptions when testing the provider.

| ID | Steps | Expected result |
|---|---|---|
| **CACHE-01** | Load Dashboard twice as account A. Check Redis for `taskflow:dashboard:v1:*` keys. Sign in as B and open Dashboard. | The second request can use A's cached result. B's metrics have separate keys and show only B's personal tasks. |
| **CACHE-02** | Mark a personal task Done or change one of its tags, then reopen Dashboard. Pause local Redis and repeat the task update. | Dashboard shows the updated statistics and analytics. While Redis is unavailable, the same endpoints continue to return MySQL data. |
| **AI-01** | Generate suggestions in **Create Task**. Add selected steps to the draft, edit a step, and apply the suggested deadline. Save and open the task. | Only the selected and edited steps are saved, along with the chosen deadline. |
| **AI-02** | Open **Edit Task** on a project task that already has checklist steps. Generate suggestions, use only the checklist, and save. | New steps are appended without duplicating existing titles or altering the original deadline. |
| **AI-03** | Try generating with `OPENAI_API_KEY` unset. Then create the task manually. | The assistant shows a configuration message. The task form still saves normally. |

---

## 4. Bug Reporting Template

Use the following standardized format for logging bugs:

```markdown
### [BUG-ID] Title of the Defect

- **Environment**: OS (Windows 11), Browser (Chrome 122), Frontend (Next.js 14), Backend (NestJS 10), Database (MySQL 8.0)
- **Severity**: [Critical / High / Medium / Low]
- **Priority**: [P1 - Urgent / P2 - High / P3 - Normal / P4 - Low]
- **Status**: [New / In Progress / Verified / Closed]

#### Preconditions
- Steps or data required before reproduction.

#### Steps to Reproduce
1. Step 1...
2. Step 2...
3. Step 3...

#### Expected Result
- What the software should do according to specifications.

#### Actual Result
- What the software actually did.

#### Evidence / Logs
- Error messages, HTTP response codes, console errors, or screenshots.
```

---

## 5. Sample Bug Reports (Portfolio QA Reference)

### [BUG-001] Cross-tenant data leak if userId omitted from task update query

- **Environment**: Node v24.11.0, NestJS 10, MySQL 8.0
- **Severity**: Critical
- **Priority**: P1 - Urgent
- **Status**: Closed (Fixed)

#### Preconditions
- User A owns Task `id: "8ef96efc-..."`.
- User B has a valid JWT token.

#### Steps to Reproduce
1. Send `PATCH /api/tasks/8ef96efc-...` with User B's Authorization Bearer header.
2. Provide payload `{ "title": "Tampered Title" }`.

#### Expected Result
- Server must return `HTTP 404 Not Found` or `HTTP 403 Forbidden`. User A's task title remains unchanged.

#### Actual Result
- Server returned `HTTP 200 OK` and allowed User B to overwrite User A's task because the repository query was `prisma.task.update({ where: { id } })` without checking `userId`.

#### Resolution
- Enforced `findOne(userId, id)` before any update or delete operation in `TasksService`. Verified with automated test suite.

---

### [BUG-002] Division by zero in completion rate when user has no tasks

- **Environment**: Next.js 14.2, NestJS 10
- **Severity**: Low
- **Priority**: P3 - Normal
- **Status**: Closed (Fixed)

#### Preconditions
- Brand new registered user with 0 tasks.

#### Steps to Reproduce
1. Register new user.
2. Open Dashboard overview `/dashboard`.

#### Expected Result
- Completion rate displays `0%`.

#### Actual Result
- Dashboard rendered `NaN%` because formula was `(completed / total) * 100` where `total = 0`.

#### Resolution
- Updated `DashboardService`: `totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(1)) : 0`.
