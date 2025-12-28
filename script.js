/**
 * ProTask Manager - Week 4 Final Implementation
 * Handles Logic for Dashboard, Calendar, List Management, and Settings
 */

const App = {
    // --- State Management ---
    data: {
        todos: [],
        lists: [
            { id: 'list-personal', name: 'Personal', icon: 'fa-user' },
            { id: 'list-work', name: 'Work', icon: 'fa-briefcase' },
            { id: 'list-shopping', name: 'Shopping', icon: 'fa-cart-shopping' }
        ],
        settings: {
            theme: 'light',
            sound: true,
            startView: 'dashboard',
            role: 'owner' // owner, editor, viewer
        },
        user: {
            name: 'Demo User'
        }
    },
    
    state: {
        currentView: 'dashboard',
        currentFilter: 'all', // 'all', 'today', 'upcoming', or list-id
        currentMonth: new Date(),
        selectedTodos: new Set(),
        searchQuery: ''
    },

    // --- Initialization ---
    async init() {
        console.log('Initializing ProTask...');
        
        // 1. Load Data
        await this.storage.load();
        
        // 2. Apply Settings
        this.applyTheme(this.data.settings.theme);
        document.getElementById('settingSound').checked = this.data.settings.sound;
        document.getElementById('settingRole').value = this.data.settings.role;
        document.getElementById('currentUserRole').textContent = this.data.settings.role.toUpperCase();

        // 3. Render Initial Components
        this.renderSidebarLists();
        this.setupEventListeners();
        this.startNotificationService();

        // 4. Navigate to Start View
        this.router(this.data.settings.startView);
        
        // 5. Update Global Search Placeholder
        this.updateStats();
    },

    // --- Mock API / Storage Layer (Week 3 Requirement: Async/Await) ---
    storage: {
        async save() {
            // Simulate network delay
            // await new Promise(r => setTimeout(r, 200)); 
            localStorage.setItem('protask_data', JSON.stringify(App.data));
            App.showToast('Autosaved');
        },
        
        async load() {
            // Skeleton loader visual is handled in HTML structure, 
            // but here we simulate async fetching
            const stored = localStorage.getItem('protask_data');
            if (stored) {
                App.data = JSON.parse(stored);
            }
        }
    },

    // --- Router / View Switcher ---
    router(viewName, filter = null) {
        // Hide all views
        document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));

        // Show selected view
        const targetView = document.getElementById(`view-${viewName}`);
        if (targetView) targetView.classList.remove('hidden');

        // Update State
        this.state.currentView = viewName;
        if (filter) this.state.currentFilter = filter;

        // Update Title
        const titleMap = {
            'dashboard': 'Dashboard',
            'calendar': 'Calendar',
            'settings': 'Settings',
            'list': filter === 'today' ? "My Day" : 
                    filter === 'upcoming' ? "Upcoming Tasks" : 
                    this.getListTitle(filter)
        };
        document.getElementById('pageTitle').innerText = titleMap[viewName] || 'Tasks';

        // Refresh Specific View Data
        if (viewName === 'dashboard') this.renderDashboard();
        if (viewName === 'calendar') this.renderCalendar();
        if (viewName === 'list') this.renderTodoList();

        // Sidebar Active State
        // Simple logic to highlight correct button
        const btn = document.querySelector(`.nav-btn[data-view="${viewName}"][data-filter="${filter || ''}"]`) 
                 || document.querySelector(`.nav-btn[data-view="${viewName}"]`);
        if(btn) btn.classList.add('active');
    },

    // --- Logic: Dashboard ---
    renderDashboard() {
        const todayStr = new Date().toISOString().split('T')[0];
        
        // Stats Calculation
        const completedToday = this.data.todos.filter(t => t.completed && t.completedAt?.startsWith(todayStr)).length;
        const pendingHigh = this.data.todos.filter(t => !t.completed && t.priority === 'high').length;
        
        // Efficiency (Completed / Total Created This Week) - Simplified for demo
        const totalActive = this.data.todos.filter(t => !t.completed).length;
        const totalDone = this.data.todos.filter(t => t.completed).length;
        const efficiency = totalDone + totalActive === 0 ? 0 : Math.round((totalDone / (totalDone + totalActive)) * 100);

        // Update DOM
        this.animateValue("statCompletedToday", completedToday);
        this.animateValue("statPending", pendingHigh);
        document.getElementById('statEfficiency').innerText = `${efficiency}%`;

        // Render Simple Goal/Chart Placeholder
        const goalsList = document.getElementById('goalsList');
        goalsList.innerHTML = `
            <li>🎯 Complete ${pendingHigh} High Priority Tasks</li>
            <li>📅 ${this.data.todos.filter(t => t.dueDate === todayStr && !t.completed).length} Tasks Due Today</li>
        `;
    },

    // --- Logic: Calendar ---
    renderCalendar() {
        const grid = document.getElementById('calendarGrid');
        grid.innerHTML = ''; // Clear

        const date = this.state.currentMonth;
        const year = date.getFullYear();
        const month = date.getMonth();

        document.getElementById('calendarMonthYear').innerText = 
            date.toLocaleString('default', { month: 'long', year: 'numeric' });

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // Empty cells for previous month
        for (let i = 0; i < firstDay; i++) {
            const cell = document.createElement('div');
            grid.appendChild(cell);
        }

        // Days
        const todayStr = new Date().toISOString().split('T')[0];
        
        for (let i = 1; i <= daysInMonth; i++) {
            const cell = document.createElement('div');
            cell.className = 'calendar-day';
            
            // Format YYYY-MM-DD (local time approximation)
            const currentDayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            
            if (currentDayStr === todayStr) cell.classList.add('today');

            // Date Number
            const num = document.createElement('div');
            num.innerText = i;
            num.style.fontSize = '0.8rem';
            num.style.marginBottom = '5px';
            cell.appendChild(num);

            // Find Tasks for this day
            const dayTasks = this.data.todos.filter(t => t.dueDate === currentDayStr && !t.completed);
            
            dayTasks.forEach(task => {
                const badge = document.createElement('div');
                badge.className = 'calendar-task';
                badge.innerText = task.title;
                badge.onclick = (e) => {
                    e.stopPropagation();
                    this.openModal(task);
                };
                cell.appendChild(badge);
            });

            // Click to add task on this date
            cell.onclick = () => {
                this.openModal(null, currentDayStr);
            };

            grid.appendChild(cell);
        }
    },

    // --- Logic: Todo List ---
    renderTodoList() {
        const container = document.getElementById('todoListContainer');
        container.innerHTML = '';

        // Filter Logic
        let tasks = this.data.todos;
        const filter = this.state.currentFilter;
        const search = this.state.searchQuery.toLowerCase();
        
        // 1. Category/Date Filter
        if (filter === 'today') {
            const today = new Date().toISOString().split('T')[0];
            tasks = tasks.filter(t => t.dueDate === today);
        } else if (filter === 'upcoming') {
            // Simplified: Tasks due in future
            const today = new Date().toISOString().split('T')[0];
            tasks = tasks.filter(t => t.dueDate > today);
        } else if (filter !== 'all' && filter.startsWith('list-')) {
            tasks = tasks.filter(t => t.category === filter);
        }

        // 2. Search Filter
        if (search) {
            tasks = tasks.filter(t => t.title.toLowerCase().includes(search));
        }

        // 3. Sort
        const sortMode = document.getElementById('sortSelect').value;
        tasks.sort((a, b) => {
            if (sortMode === 'priority') {
                const pMap = { high: 1, medium: 2, low: 3 };
                return pMap[a.priority] - pMap[b.priority];
            } else if (sortMode === 'date') {
                return new Date(a.dueDate || '9999-12-31') - new Date(b.dueDate || '9999-12-31');
            } else {
                return b.createdAt - a.createdAt;
            }
        });

        // Render
        if (tasks.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding: 2rem; color: #999;">No tasks found. Relax! 🌴</div>`;
            return;
        }

        tasks.forEach(task => {
            const div = document.createElement('div');
            div.className = `todo-item ${task.completed ? 'completed' : ''}`;
            div.innerHTML = `
                <input type="checkbox" 
                    ${task.completed ? 'checked' : ''} 
                    onchange="App.toggleTask('${task.id}')">
                
                <div class="todo-content" onclick="App.openModal('${task.id}')" style="cursor:pointer">
                    <div class="todo-text">${task.title}</div>
                    <div class="todo-meta">
                        <span class="priority-dot p-${task.priority}"></span>
                        <span>${task.dueDate || 'No Date'}</span>
                        ${task.subtasks.length > 0 ? `<span><i class="fa-solid fa-list-check"></i> ${task.subtasks.filter(s=>s.done).length}/${task.subtasks.length}</span>` : ''}
                    </div>
                </div>

                <div class="actions">
                     ${this.data.settings.role === 'owner' ? `
                     <button class="icon-btn danger" onclick="App.deleteTask('${task.id}')">
                        <i class="fa-solid fa-trash"></i>
                     </button>` : ''}
                </div>
            `;
            container.appendChild(div);
        });
        
        // Update selection count (for bulk actions - Week 2)
        document.getElementById('selectedCount').innerText = `${this.state.selectedTodos.size} selected`;
    },

    // --- CRUD Operations ---
    saveTask(e) {
        e.preventDefault();
        
        const id = document.getElementById('editTodoId').value;
        const title = document.getElementById('todoTitle').value;
        const desc = document.getElementById('todoDesc').value;
        const date = document.getElementById('todoDate').value;
        const priority = document.getElementById('todoPriority').value;
        const category = document.getElementById('todoCategory').value;

        // Collect Subtasks from DOM
        const subtasks = [];
        document.querySelectorAll('.subtask-item').forEach(el => {
            subtasks.push({
                text: el.querySelector('span').innerText,
                done: el.querySelector('input').checked
            });
        });

        if (id) {
            // Edit
            const index = this.data.todos.findIndex(t => t.id === id);
            if (index !== -1) {
                this.data.todos[index] = { ...this.data.todos[index], title, desc, dueDate: date, priority, category, subtasks };
            }
        } else {
            // New
            const newTask = {
                id: Date.now().toString(),
                title,
                desc,
                dueDate: date,
                priority,
                category,
                completed: false,
                createdAt: Date.now(),
                subtasks
            };
            this.data.todos.push(newTask);
        }

        this.storage.save();
        this.closeModal();
        this.router(this.state.currentView, this.state.currentFilter); // Refresh
        this.showToast('Task Saved!');
    },

    toggleTask(id) {
        const task = this.data.todos.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            task.completedAt = task.completed ? new Date().toISOString() : null;
            
            if (task.completed && this.data.settings.sound) {
                document.getElementById('soundSuccess').play().catch(e => console.log('Audio blocked'));
            }
            
            this.storage.save();
            this.renderDashboard(); // Update stats
            
            // Visual toggle without full re-render for performance
            this.renderTodoList(); 
        }
    },

    deleteTask(id) {
        if (!confirm('Are you sure?')) return;
        this.data.todos = this.data.todos.filter(t => t.id !== id);
        this.storage.save();
        this.router(this.state.currentView, this.state.currentFilter);
    },

    // --- Subtask Logic ---
    addSubtaskDOM(text, done = false) {
        const list = document.getElementById('subtaskList');
        const div = document.createElement('div');
        div.className = 'subtask-item';
        div.innerHTML = `
            <input type="checkbox" ${done ? 'checked' : ''}>
            <span style="flex:1">${text}</span>
            <button type="button" class="icon-btn" onclick="this.parentElement.remove()">&times;</button>
        `;
        list.appendChild(div);
    },

    // --- Modal Logic ---
    openModal(taskOrId = null, defaultDate = null) {
        const modal = document.getElementById('todoModal');
        const form = document.getElementById('todoForm');
        
        // Reset Form
        form.reset();
        document.getElementById('subtaskList').innerHTML = '';
        document.getElementById('editTodoId').value = '';

        // Populate Categories
        const catSelect = document.getElementById('todoCategory');
        catSelect.innerHTML = this.data.lists.map(l => `<option value="${l.id}">${l.name}</option>`).join('');

        if (typeof taskOrId === 'string') {
            // It's an ID
            const task = this.data.todos.find(t => t.id === taskOrId);
            this.fillModal(task);
        } else if (typeof taskOrId === 'object' && taskOrId !== null) {
            // It's an object
            this.fillModal(taskOrId);
        } else {
            // New Task
            document.getElementById('modalTitle').innerText = 'New Task';
            if(defaultDate) document.getElementById('todoDate').value = defaultDate;
        }

        modal.classList.remove('hidden');
    },

    fillModal(task) {
        document.getElementById('modalTitle').innerText = 'Edit Task';
        document.getElementById('editTodoId').value = task.id;
        document.getElementById('todoTitle').value = task.title;
        document.getElementById('todoDesc').value = task.desc || '';
        document.getElementById('todoDate').value = task.dueDate || '';
        document.getElementById('todoPriority').value = task.priority;
        document.getElementById('todoCategory').value = task.category;

        // Fill Subtasks
        if (task.subtasks) {
            task.subtasks.forEach(st => this.addSubtaskDOM(st.text, st.done));
        }
    },

    closeModal() {
        document.getElementById('todoModal').classList.add('hidden');
    },

    // --- Helper Functions ---
    renderSidebarLists() {
        const container = document.getElementById('projectListContainer');
        container.innerHTML = this.data.lists.map(l => `
            <button class="nav-btn" data-view="list" data-filter="${l.id}" onclick="App.router('list', '${l.id}')">
                <i class="fa-solid ${l.icon}"></i> ${l.name}
            </button>
        `).join('');
    },

    createNewList() {
        const name = prompt("List Name:");
        if (name) {
            const id = 'list-' + Date.now();
            this.data.lists.push({ id, name, icon: 'fa-list' });
            this.storage.save();
            this.renderSidebarLists();
        }
    },

    getListTitle(id) {
        const list = this.data.lists.find(l => l.id === id);
        return list ? list.name : 'Tasks';
    },

    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        this.data.settings.theme = theme;
    },

    toggleTheme() {
        const newTheme = this.data.settings.theme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
        this.storage.save();
    },

    updateStats() {
        const count = this.data.todos.filter(t => !t.completed && t.dueDate && t.dueDate < new Date().toISOString().split('T')[0]).length;
        document.getElementById('notificationCount').innerText = count;
        if(count > 0) document.getElementById('notificationCount').style.display = 'block';
        else document.getElementById('notificationCount').style.display = 'none';
    },

    animateValue(id, value) {
        const obj = document.getElementById(id);
        obj.innerText = value; // Could add count-up animation here
    },
    
    showToast(msg) {
        // Simple console log for now, or could implement a div popup
        console.log(`Toast: ${msg}`);
    },

    startNotificationService() {
        // Check every minute for due tasks (Week 3)
        if ("Notification" in window && Notification.permission !== "granted") {
            Notification.requestPermission();
        }

        setInterval(() => {
            const now = new Date();
            const timeStr = now.toISOString().split('T')[0];
            const dueTasks = this.data.todos.filter(t => t.dueDate === timeStr && !t.completed);
            
            if (dueTasks.length > 0 && Notification.permission === "granted") {
                new Notification("Tasks Due Today!", {
                    body: `You have ${dueTasks.length} tasks due today.`
                });
            }
        }, 60000 * 60); // Check every hour
    },

    // --- Event Listeners ---
    setupEventListeners() {
        // Sidebar Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Determine logic based on data attributes (handled inline for generated elements, listener for static)
                if(btn.dataset.view) {
                    this.router(btn.dataset.view, btn.dataset.filter);
                }
            });
        });

        // Add Task Button
        document.getElementById('addTaskBtn').addEventListener('click', () => this.openModal());

        // Modal
        document.querySelector('.close-modal').addEventListener('click', () => this.closeModal());
        document.getElementById('todoForm').addEventListener('submit', (e) => this.saveTask(e));

        // Subtask Add
        document.getElementById('addSubtaskBtn').addEventListener('click', () => {
            const input = document.getElementById('newSubtaskInput');
            if (input.value.trim()) {
                this.addSubtaskDOM(input.value.trim());
                input.value = '';
            }
        });

        // Create List
        document.getElementById('createNewListBtn').addEventListener('click', () => this.createNewList());

        // Search
        document.getElementById('globalSearch').addEventListener('input', (e) => {
            this.state.searchQuery = e.target.value;
            if (this.state.currentView === 'list') this.renderTodoList();
        });

        // Calendar Nav
        document.getElementById('prevMonth').addEventListener('click', () => {
            this.state.currentMonth.setMonth(this.state.currentMonth.getMonth() - 1);
            this.renderCalendar();
        });
        document.getElementById('nextMonth').addEventListener('click', () => {
            this.state.currentMonth.setMonth(this.state.currentMonth.getMonth() + 1);
            this.renderCalendar();
        });

        // Settings
        document.getElementById('themeToggle').addEventListener('click', () => this.toggleTheme());
        document.getElementById('settingRole').addEventListener('change', (e) => {
            this.data.settings.role = e.target.value;
            this.storage.save();
            location.reload(); // Simple reload to apply perms
        });
        document.getElementById('clearDataBtn').addEventListener('click', () => {
            if(confirm("Delete everything?")) {
                localStorage.clear();
                location.reload();
            }
        });
        document.getElementById('exportDataBtn').addEventListener('click', () => {
             const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.data));
             const downloadAnchorNode = document.createElement('a');
             downloadAnchorNode.setAttribute("href",     dataStr);
             downloadAnchorNode.setAttribute("download", "protask_backup.json");
             document.body.appendChild(downloadAnchorNode); // required for firefox
             downloadAnchorNode.click();
             downloadAnchorNode.remove();
        });
        
        // Sorting
        document.getElementById('sortSelect').addEventListener('change', () => this.renderTodoList());

        // Sidebar Mobile Toggle
        document.getElementById('sidebarToggle').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        // Keyboard Shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.closeModal();
            if (e.key === 'n' && !e.target.matches('input, textarea')) {
                e.preventDefault();
                this.openModal();
            }
            if (e.key === '/' && !e.target.matches('input, textarea')) {
                e.preventDefault();
                document.getElementById('globalSearch').focus();
            }
        });
    }
};

// Start the App
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});