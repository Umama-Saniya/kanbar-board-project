const SUPABASE_URL = 'https://lvptqzfngrivymougbqz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx2cHRxemZuZ3Jpdnltb3VnYnF6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4NzcxMDgsImV4cCI6MjA5ODQ1MzEwOH0.gzwAOabx72u70YYm7BwELbUjRj9lbMfkcIXwbIOum58';

const supabasee = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
console.log("Supabase object", supabasee);
// ============================================
// DOM ELEMENTS
// ============================================

const addTaskForm = document.getElementById('addTaskForm');
const taskTitle = document.getElementById('taskTitle');
const taskDescription = document.getElementById('taskDescription');
const taskPriority = document.getElementById('taskPriority');
const taskAssignee = document.getElementById('taskAssignee');
const addTaskBtn = document.getElementById('addTaskBtn');
const activityLog = document.getElementById('activityLog');
const connectionStatus = document.getElementById('connectionStatus');

// Column task lists
const columns = {
    todo: document.getElementById('todo-tasks'),
    in_progress: document.getElementById('inprogress-tasks'),
    done: document.getElementById('done-tasks')
};

// Column counts
const counts = {
    todo: document.getElementById('todo-count'),
    in_progress: document.getElementById('inprogress-count'),
    done: document.getElementById('done-count')
};

// ============================================
// RENDER FUNCTIONS
// ============================================

function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.id = `task-${task.id}`;

    const nextStatus = getNextStatus(task.status);
    const prevStatus = getPrevStatus(task.status);

    card.innerHTML = `
        <div class="task-title">${escapeHtml(task.title)}</div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
        <div class="task-meta">
            <span class="task-assignee">${escapeHtml(task.assigned_to)}</span>
            <span class="task-priority p${task.priority}">P${task.priority}</span>
        </div>
        <div class="task-actions">
            ${prevStatus ? `<button class="move-btn" onclick="moveTask('${task.id}', '${prevStatus}')">← ${formatStatus(prevStatus)}</button>` : ''}
            ${nextStatus ? `<button class="move-btn" onclick="moveTask('${task.id}', '${nextStatus}')">→ ${formatStatus(nextStatus)}</button>` : ''}
            <button class="delete-btn" onclick="deleteTask('${task.id}')">Delete</button>
        </div>
    `;

    return card;
}

function getNextStatus(current) {
    const flow = { todo: 'in_progress', in_progress: 'done', done: null };
    return flow[current];
}

function getPrevStatus(current) {
    const flow = { todo: null, in_progress: 'todo', done: 'in_progress' };
    return flow[current];
}

function formatStatus(status) {
    const labels = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };
    return labels[status] || status;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function renderTasks(tasks) {
    // Clear all columns
    Object.values(columns).forEach(col => col.innerHTML = '');

    // Group tasks by status and render
    const grouped = { todo: [], in_progress: [], done: [] };
    tasks.forEach(task => {
        if (grouped[task.status]) {
            grouped[task.status].push(task);
        }
    });

    // Sort each group by priority (1 = highest)
    Object.keys(grouped).forEach(status => {
        grouped[status].sort((a, b) => a.priority - b.priority);
        grouped[status].forEach(task => {
            columns[status].appendChild(createTaskCard(task));
        });
        counts[status].textContent = grouped[status].length;
    });
}

// ============================================
// DATA OPERATIONS (CRUD)
// ============================================

async function loadTasks() {
    const { data, error } = await supabasee
        .from('tasks')
        .select('*')
        .order('priority', { ascending: true });

    if (error) {
        console.error('Error loading tasks:', error);
        logActivity('Failed to load tasks: ' + error.message, 'error');
        return;
    }

    renderTasks(data);
    logActivity('Tasks loaded successfully', 'system');
}

async function addTask(title, description, priority, assignee) {
    addTaskBtn.disabled = true;
    addTaskBtn.textContent = 'Adding...';

    const { data, error } = await supabasee
        .from('tasks')
        .insert([{
            title: title.trim(),
            description: description.trim(),
            priority: parseInt(priority),
            assigned_to: assignee.trim() || 'unassigned',
            status: 'todo'
        }])
        .select();

    addTaskBtn.disabled = false;
    addTaskBtn.textContent = 'Add Task';

    if (error) {
        console.error('Error adding task:', error);
        logActivity('Failed to add task: ' + error.message, 'error');
        return;
    }

    // Note: We don't manually render here — Realtime will handle it!
    logActivity(`You added: "${title}"`, 'insert');
}

async function moveTask(taskId, newStatus) {
    const { error } = await supabasee
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', taskId);

    if (error) {
        console.error('Error moving task:', error);
        logActivity('Failed to move task: ' + error.message, 'error');
    }
    // Realtime will handle the UI update
}

async function deleteTask(taskId) {
    const { error } = await supabasee
        .from('tasks')
        .delete()
        .eq('id', taskId);

    if (error) {
        console.error('Error deleting task:', error);
        logActivity('Failed to delete task: ' + error.message, 'error');
    }
    // Realtime will handle the UI update
}

// ============================================
// ACTIVITY LOG
// ============================================

function logActivity(message, type = 'info') {
    const item = document.createElement('div');
    item.className = 'activity-item';

    const time = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });

    const icons = {
        insert: '➕',
        update: '✏️',
        delete: '🗑️',
        system: '⚡',
        error: '❌',
        info: 'ℹ️'
    };

    item.innerHTML = `
        <span class="activity-time">${time}</span>
        <span class="activity-message">${icons[type] || 'ℹ️'} ${message}</span>
    `;

    // Insert at top
    activityLog.insertBefore(item, activityLog.firstChild);

    // Keep only last 50 entries
    while (activityLog.children.length > 50) {
        activityLog.removeChild(activityLog.lastChild);
    }
}

// ============================================
// REALTIME SUBSCRIPTION
// ============================================

function subscribeToChanges() {
    const channel = supabasee
        .channel('tasks-changes')
        .on(
            'postgres_changes',
            {
                event: '*',      // Listen to all events (INSERT, UPDATE, DELETE)
                schema: 'public',
                table: 'tasks'
            },
            (payload) => {
                handleRealtimeEvent(payload);
            }
        )
        .subscribe((status) => {
            updateConnectionStatus(status);
        });

    return channel;
}

function handleRealtimeEvent(payload) {
    console.log('Realtime event:', payload);

    switch (payload.eventType) {
        case 'INSERT':
            handleInsert(payload.new);
            break;
        case 'UPDATE':
            handleUpdate(payload.new, payload.old);
            break;
        case 'DELETE':
            handleDelete(payload.old);
            break;
    }
}

function handleInsert(newTask) {
    // Add the new task card to the appropriate column
    const card = createTaskCard(newTask);
    columns[newTask.status].insertBefore(card, columns[newTask.status].firstChild);

    // Update count
    const currentCount = parseInt(counts[newTask.status].textContent);
    counts[newTask.status].textContent = currentCount + 1;

    // Highlight animation
    card.classList.add('highlight');

    logActivity(
        `<span class="highlight-text">${escapeHtml(newTask.title)}</span> added to ${formatStatus(newTask.status)}`,
        'insert'
    );
}

function handleUpdate(newTask, oldTask) {
    // Remove old card
    const existingCard = document.getElementById(`task-${newTask.id}`);
    if (existingCard) {
        existingCard.remove();
    }

    // Update old column count
    if (oldTask.status !== newTask.status) {
        const oldCount = parseInt(counts[oldTask.status].textContent);
        counts[oldTask.status].textContent = Math.max(0, oldCount - 1);
    }

    // Add updated card to correct column
    const card = createTaskCard(newTask);
    columns[newTask.status].insertBefore(card, columns[newTask.status].firstChild);

    // Update new column count
    if (oldTask.status !== newTask.status) {
        const newCount = parseInt(counts[newTask.status].textContent);
        counts[newTask.status].textContent = newCount + 1;
    }

    // Highlight
    card.classList.add('highlight');

    // Log what changed
    if (oldTask.status !== newTask.status) {
        logActivity(
            `<span class="highlight-text">${escapeHtml(newTask.title)}</span> moved from ${formatStatus(oldTask.status)} → ${formatStatus(newTask.status)}`,
            'update'
        );
    } else {
        logActivity(
            `<span class="highlight-text">${escapeHtml(newTask.title)}</span> was updated`,
            'update'
        );
    }
}

function handleDelete(oldTask) {
    // Remove the card
    const card = document.getElementById(`task-${oldTask.id}`);
    if (card) {
        card.style.opacity = '0';
        card.style.transform = 'translateX(20px)';
        setTimeout(() => card.remove(), 300);
    }

    // Update count
    const currentCount = parseInt(counts[oldTask.status].textContent);
    counts[oldTask.status].textContent = Math.max(0, currentCount - 1);

    logActivity(
        `<span class="highlight-text">${escapeHtml(oldTask.title)}</span> was deleted`,
        'delete'
    );
}

// ============================================
// CONNECTION STATUS
// ============================================

function updateConnectionStatus(status) {
    const dot = connectionStatus.querySelector('.status-dot');
    const text = connectionStatus.querySelector('.status-text');

    switch (status) {
        case 'SUBSCRIBED':
            dot.className = 'status-dot connected';
            text.textContent = 'Connected — Live';
            logActivity('Realtime connection established', 'system');
            break;
        case 'CHANNEL_ERROR':
            dot.className = 'status-dot error';
            text.textContent = 'Connection Error';
            logActivity('Realtime connection error', 'error');
            break;
        case 'TIMED_OUT':
            dot.className = 'status-dot error';
            text.textContent = 'Connection Timed Out';
            logActivity('Realtime connection timed out', 'error');
            break;
        case 'CLOSED':
            dot.className = 'status-dot error';
            text.textContent = 'Disconnected';
            logActivity('Realtime connection closed', 'error');
            break;
        default:
            dot.className = 'status-dot';
            text.textContent = 'Connecting...';
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

addTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = taskTitle.value;
    const description = taskDescription.value;
    const priority = taskPriority.value;
    const assignee = taskAssignee.value;

    if (!title.trim()) return;

    await addTask(title, description, priority, assignee);

    // Clear form
    taskTitle.value = '';
    taskDescription.value = '';
    taskPriority.value = '3';
    taskAssignee.value = '';
    taskTitle.focus();
});

// ============================================
// INITIALIZATION
// ============================================

async function init() {
    logActivity('Initializing app...', 'system');

    // Load existing tasks
    await loadTasks();

    // Subscribe to realtime changes
    subscribeToChanges();
}

// Start the app
init();
