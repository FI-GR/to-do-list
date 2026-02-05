const STORAGE_KEY = 'todolist_items_v1';

/**
 * @typedef {{ id: string; text: string; completed: boolean; createdAt: number }} Todo
 */

/**
 * State
 * @type {Todo[]}
 */
let todos = [];

// DOM elements
const form = document.getElementById('todo-form');
const input = document.getElementById('todo-input');
const listEl = document.getElementById('todo-list');
const countEl = document.getElementById('todo-count');
const clearCompletedBtn = document.getElementById('clear-completed');
const itemTemplate = /** @type {HTMLTemplateElement | null} */ (
  document.getElementById('todo-item-template')
);

// ---------- LocalStorage helpers ----------

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      todos = [];
      return;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      todos = parsed.map((t) => ({
        id: String(t.id ?? crypto.randomUUID?.() ?? Date.now().toString()),
        text: String(t.text ?? ''),
        completed: Boolean(t.completed),
        createdAt: Number(t.createdAt ?? Date.now()),
      }));
    } else {
      todos = [];
    }
  } catch (err) {
    console.error('Failed to read from localStorage', err);
    todos = [];
  }
}

function saveTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch (err) {
    console.error('Failed to write to localStorage', err);
  }
}

// ---------- CRUD helpers ----------

/**
 * @param {string} text
 */
function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) return;

  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  todos.unshift({
    id,
    text: trimmed,
    completed: false,
    createdAt: Date.now(),
  });
  saveTodos();
  renderTodos();
}

/**
 * @param {string} id
 * @param {Partial<Pick<Todo, 'text' | 'completed'>>} patch
 */
function updateTodo(id, patch) {
  const idx = todos.findIndex((t) => t.id === id);
  if (idx === -1) return;
  todos[idx] = { ...todos[idx], ...patch };
  saveTodos();
  renderTodos();
}

/**
 * @param {string} id
 */
function deleteTodo(id) {
  todos = todos.filter((t) => t.id !== id);
  saveTodos();
  renderTodos();
}

function clearCompleted() {
  todos = todos.filter((t) => !t.completed);
  saveTodos();
  renderTodos();
}

// ---------- Rendering ----------

function renderTodos() {
  listEl.innerHTML = '';

  if (!todos.length) {
    const empty = document.createElement('div');
    empty.className = 'todo-empty';
    empty.textContent = 'No tasks yet. Add your first one!';
    listEl.appendChild(empty);
    updateCount();
    return;
  }

  todos
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((todo) => {
      const item = createTodoElement(todo);
      listEl.appendChild(item);
    });

  updateCount();
}

/**
 * @param {Todo} todo
 */
function createTodoElement(todo) {
  let li;

  if (itemTemplate && 'content' in itemTemplate) {
    li = itemTemplate.content.firstElementChild.cloneNode(true);
  } else {
    li = document.createElement('li');
    li.className = 'todo-item';
    li.innerHTML = `
      <label class="todo-item-left">
        <input type="checkbox" class="todo-checkbox" />
        <span class="todo-text"></span>
      </label>
      <div class="todo-actions">
        <button class="btn-icon btn-edit" title="Sửa">✏️</button>
        <button class="btn-icon btn-delete" title="Xoá">🗑</button>
      </div>
    `;
  }

  const checkbox = li.querySelector('.todo-checkbox');
  const textSpan = li.querySelector('.todo-text');
  const editBtn = li.querySelector('.btn-edit');
  const deleteBtn = li.querySelector('.btn-delete');

  if (!(checkbox instanceof HTMLInputElement)) return document.createElement('li');
  if (!(textSpan instanceof HTMLElement)) return document.createElement('li');

  li.dataset.id = todo.id;
  textSpan.textContent = todo.text;
  checkbox.checked = todo.completed;
  if (todo.completed) {
    li.classList.add('completed');
  }

  checkbox.addEventListener('change', () => {
    const completed = checkbox.checked;
    updateTodo(todo.id, { completed });
  });

  if (editBtn instanceof HTMLElement) {
    editBtn.addEventListener('click', () => {
      enterEditMode(li, todo);
    });
  }

  if (deleteBtn instanceof HTMLElement) {
    deleteBtn.addEventListener('click', () => {
      deleteTodo(todo.id);
    });
  }

  return li;
}

function updateCount() {
  const total = todos.length;
  const remaining = todos.filter((t) => !t.completed).length;
  countEl.textContent = `${remaining}/${total} tasks remaining`;

  const hasCompleted = todos.some((t) => t.completed);
  if (clearCompletedBtn) {
    clearCompletedBtn.disabled = !hasCompleted;
    clearCompletedBtn.style.display = hasCompleted ? '' : 'none';
  }
}

// ---------- Edit mode ----------

/**
 * @param {HTMLElement} li
 * @param {Todo} todo
 */
function enterEditMode(li, todo) {
  const left = li.querySelector('.todo-item-left');
  if (!(left instanceof HTMLElement)) return;

  const currentText = todo.text;

  // Remove label content
  left.innerHTML = '';

  const inputEdit = document.createElement('input');
  inputEdit.type = 'text';
  inputEdit.className = 'todo-edit-input';
  inputEdit.value = currentText;
  left.appendChild(inputEdit);

  inputEdit.focus();
  inputEdit.setSelectionRange(currentText.length, currentText.length);

  const finishEdit = (commit) => {
    if (commit) {
      const newText = inputEdit.value.trim();
      if (newText && newText !== todo.text) {
        updateTodo(todo.id, { text: newText });
        return;
      }
    }
    // re-render to reset UI
    renderTodos();
  };

  inputEdit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      finishEdit(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      finishEdit(false);
    }
  });

  inputEdit.addEventListener('blur', () => {
    finishEdit(true);
  });
}

// ---------- Event bindings ----------

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!input) return;
  const value = input.value;
  addTodo(value);
  input.value = '';
});

clearCompletedBtn.addEventListener('click', () => {
  if (!todos.some((t) => t.completed)) return;
  if (confirm('Are you sure you want to delete all completed tasks?')) {
    clearCompleted();
  }
});

// ---------- Init ----------

loadTodos();
renderTodos();

