import { listCategories, createCategory, updateCategory, deleteCategory } from './api.js';
import { escapeHtml } from './format.js';

const main = document.querySelector('.page-main');
const body = document.getElementById('category-body');
const addButton = document.getElementById('add-category');
const emptyState = document.getElementById('empty-state');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const dialog = document.getElementById('category-dialog');
const form = document.getElementById('category-form');
const title = document.getElementById('category-title');
const nameInput = document.getElementById('category-name');
const typeInput = document.getElementById('category-type');
const formError = document.getElementById('category-form-error');
const submitButton = document.getElementById('category-submit');
const cancelButton = document.getElementById('category-cancel');
const closeButton = document.getElementById('category-close');
const deleteButton = document.getElementById('category-delete');
const toast = document.getElementById('toast');

let editingId = null;
let currentCategories = [];
let toastTimer = null;

function showError(message) {
  errorMessage.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorBanner.hidden = true;
  errorMessage.textContent = '';
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = '';
}

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2400);
}

function skeletonRows() {
  return Array.from(
    { length: 3 },
    () => '<tr class="skeleton-row"><td colspan="3"><div class="skeleton"></div></td></tr>',
  ).join('');
}

function render(categories) {
  currentCategories = categories;
  body.innerHTML = categories
    .map(
      (category) => `
        <tr>
          <td data-label="Name">${escapeHtml(category.name)}</td>
          <td data-label="Type"><span class="badge badge-${category.type}">${category.type}</span></td>
          <td data-label="Actions">
            <div class="actions">
              <button type="button" class="row-action" data-action="edit" data-id="${category.id}">Edit</button>
            </div>
          </td>
        </tr>`,
    )
    .join('');
  emptyState.hidden = categories.length > 0;
}

async function load() {
  main.setAttribute('aria-busy', 'true');
  body.innerHTML = skeletonRows();
  emptyState.hidden = true;
  try {
    const categories = await listCategories();
    clearError();
    render(categories);
  } catch (error) {
    showError(error.message);
    body.innerHTML = '';
    emptyState.hidden = true;
  } finally {
    main.removeAttribute('aria-busy');
  }
}

function openDialog(category = null) {
  form.reset();
  clearFormError();
  editingId = category ? category.id : null;
  title.textContent = category ? 'Edit category' : 'Add category';
  deleteButton.hidden = !category;

  if (category) {
    nameInput.value = category.name;
    typeInput.value = category.type;
  } else {
    nameInput.value = '';
    typeInput.value = 'expense';
  }

  dialog.showModal();
  nameInput.focus();
}

async function submit() {
  clearFormError();
  const name = nameInput.value.trim();
  if (!name) {
    showFormError('Enter a category name.');
    return;
  }

  const payload = { name, type: typeInput.value };
  const isEdit = editingId !== null;

  submitButton.disabled = true;
  try {
    if (isEdit) {
      await updateCategory(editingId, payload);
    } else {
      await createCategory(payload);
    }
    dialog.close();
    await load();
    showToast(isEdit ? 'Category updated.' : 'Category added.');
  } catch (error) {
    showFormError(error.message);
  } finally {
    submitButton.disabled = false;
  }
}

addButton.addEventListener('click', () => openDialog());
cancelButton.addEventListener('click', () => dialog.close());
closeButton.addEventListener('click', () => dialog.close());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  submit();
});

errorBanner.addEventListener('click', (event) => {
  if (event.target.closest('.banner-close')) {
    clearError();
  }
});

body.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action="edit"]');
  if (!button) {
    return;
  }
  const category = currentCategories.find((item) => item.id === Number(button.dataset.id));
  if (category) {
    openDialog(category);
  }
});

deleteButton.addEventListener('click', async () => {
  if (editingId === null || !confirm('Delete this category?')) {
    return;
  }
  deleteButton.disabled = true;
  try {
    await deleteCategory(editingId);
    dialog.close();
    await load();
    showToast('Category deleted.');
  } catch (error) {
    showFormError(
      error.status === 409
        ? 'Category has transactions and cannot be deleted.'
        : error.message,
    );
  } finally {
    deleteButton.disabled = false;
  }
});

load();
