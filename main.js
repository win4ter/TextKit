// Честно стырено из старой доброй практики: кэшируем элементы в начале
const el = {
  input: document.getElementById('text-input'),
  toast: document.getElementById('toast'),
  autosave: document.getElementById('autosave-indicator'),
  limitSelect: document.getElementById('char-limit'),
  charBox: document.getElementById('stat-chars-box'),
  
  // Статы
  chars: document.getElementById('stat-chars'),
  charsNoSpace: document.getElementById('stat-chars-nospace'),
  words: document.getElementById('stat-words'),
  paragraphs: document.getElementById('stat-paragraphs'),
  time: document.getElementById('stat-time')
};

// ==========================================
// 1. СТАТИСТИКА И СЧЕТЧИКИ
// ==========================================
function updateStats() {
  const text = el.input.value;
  
  // Символы
  const charCount = text.length;
  el.chars.textContent = charCount.toLocaleString('ru-RU');
  el.charsNoSpace.textContent = text.replace(/\s/g, '').length.toLocaleString('ru-RU');
  
  // Слова (ищем буквы/цифры, отсекаем лишнее)
  const wordsMatch = text.match(/[\wа-яА-ЯёЁ]+/g);
  const wordCount = wordsMatch ? wordsMatch.length : 0;
  el.words.textContent = wordCount.toLocaleString('ru-RU');

  // Абзацы
  const paraCount = text.split(/\n+/).filter(p => p.trim().length > 0).length;
  el.paragraphs.textContent = paraCount.toLocaleString('ru-RU');

  // Время чтения (считаем ~200 слов в минуту)
  const totalSeconds = Math.ceil(wordCount / 3.3);
  let timeStr = '0 сек';
  if (totalSeconds > 0 && totalSeconds < 60) {
    timeStr = totalSeconds + ' сек';
  } else if (totalSeconds >= 60) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    timeStr = m + ' мин' + (s > 0 ? ' ' + s + ' с' : '');
  }
  el.time.textContent = timeStr;

  // Проверка лимита
  const limit = parseInt(el.limitSelect.value, 10);
  if (limit > 0 && charCount > limit) {
    el.charBox.classList.add('limit-exceeded');
  } else {
    el.charBox.classList.remove('limit-exceeded');
  }
}

// ==========================================
// 2. ЛОГИКА ИНСТРУМЕНТОВ
// ==========================================
const tools = {
  'upper': (t) => t.toUpperCase(),
  'lower': (t) => t.toLowerCase(),
  'title': (t) => t.replace(/(^|\s)\S/g, a => a.toUpperCase()),
  
  // Вот тут была ошибка. Заменил \w на явный список букв и добавил квантификатор + для знаков препинания (чтобы ловил ... или !!!)
  'sentence': (t) => t.toLowerCase().replace(/(^|[.!?]+)\s*[а-яёa-z0-9]/g, c => c.toUpperCase()),
  
  // Очистка
  'clean-spaces': (t) => t.replace(/[ \t]+/g, ' ').trim(),
  'clean-newlines': (t) => t.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim(),
  'clean-empty': (t) => t.split('\n').filter(line => line.trim() !== '').join('\n'),
  'clean-html': (t) => t.replace(/<[^>]*>/g, ''),
  
  // Сортировка и дубли
  'sort-asc': (t) => t.split('\n').sort((a, b) => a.localeCompare(b)).join('\n'),
  'sort-desc': (t) => t.split('\n').sort((a, b) => b.localeCompare(a)).join('\n'),
  'unique': (t) => [...new Set(t.split('\n'))].join('\n'),
  
  // Кодирование
  'base64-encode': (t) => {
    try { return btoa(unescape(encodeURIComponent(t))); } 
    catch(e) { showToast('Ошибка: спецсимволы не кодируются'); return t; }
  },
  'base64-decode': (t) => {
    try { return decodeURIComponent(escape(atob(t))); } 
    catch(e) { showToast('Это не похоже на Base64'); return t; }
  }
};

// Обработка кнопок сайдбара
document.querySelectorAll('[data-action]').forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    
    // Генератор рыбы
    if (action === 'lorem') {
      el.input.value = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";
    } 
    // Остальные инструменты
    else if (tools[action]) {
      if (!el.input.value) return; // Нечего обрабатывать
      el.input.value = tools[action](el.input.value);
    }
    
    updateStats();
    saveToLocal();
  });
});

// ==========================================
// 3. ПОИСК И ЗАМЕНА
// ==========================================
document.getElementById('btn-replace').addEventListener('click', () => {
  const find = document.getElementById('find-input').value;
  const replace = document.getElementById('replace-input').value;
  
  if (!find) {
    showToast('Введите текст для поиска');
    return;
  }
  
  const newText = el.input.value.split(find).join(replace);
  el.input.value = newText;
  
  updateStats();
  saveToLocal();
  showToast('Заменено!');
});

// ==========================================
// 4. КНОПКИ ДЕЙСТВИЙ (Копировать, Вставить и т.д.)
// ==========================================

// Копировать
document.getElementById('btn-copy').addEventListener('click', () => {
  if (!el.input.value) return;
  navigator.clipboard.writeText(el.input.value).then(() => {
    showToast('Скопировано в буфер');
  });
});

// Вставить
document.getElementById('btn-paste').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    el.input.value += text;
    updateStats();
    saveToLocal();
    showToast('Вставлено');
  } catch (err) {
    showToast('Браузер запретил доступ к буферу');
  }
});

// Скачать
document.getElementById('btn-download').addEventListener('click', () => {
  if (!el.input.value) return;
  const blob = new Blob([el.input.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `textkit_${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Файл сохранен');
});

// Очистить
document.getElementById('btn-clear').addEventListener('click', () => {
  if (!el.input.value) return;
  if (confirm('Точно всё стереть?')) {
    el.input.value = '';
    el.input.focus();
    updateStats();
    saveToLocal();
  }
});

// ==========================================
// 5. ТЕМА И АВТОСОХРАНЕНИЕ (LocalStorage)
// ==========================================

// Тема
const themeBtn = document.getElementById('theme-toggle');
const savedTheme = localStorage.getItem('textkit-theme');
if (savedTheme === 'light') document.body.classList.add('light');

themeBtn.addEventListener('click', () => {
  document.body.classList.toggle('light');
  localStorage.setItem('textkit-theme', document.body.classList.contains('light') ? 'light' : 'dark');
});

// Автосохранение текста
let saveTimeout;

function saveToLocal() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    localStorage.setItem('textkit-content', el.input.value);
    
    el.autosave.classList.add('show');
    setTimeout(() => el.autosave.classList.remove('show'), 1500);
  }, 1000);
}

// Восстановление текста при загрузке
const savedText = localStorage.getItem('textkit-content');
if (savedText) el.input.value = savedText;

// Слушаем ввод
el.input.addEventListener('input', () => {
  updateStats();
  saveToLocal();
});

// Слушаем смену лимита
el.limitSelect.addEventListener('change', updateStats);

// Утилита для показа тостов
let toastTimer;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2500);
}

// Запуск при старте
updateStats();