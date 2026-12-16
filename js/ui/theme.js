/**
 * Sistema de Temas
 */
export function initTheme() {
  const savedTheme = localStorage.getItem('briqueos-lite-theme-name') || 'default';
  const savedMode = localStorage.getItem('briqueos-lite-theme-mode') || 'dark';

  document.documentElement.setAttribute('data-theme', savedTheme);
  document.documentElement.setAttribute('data-mode', savedMode);

  // Seletor de tema visual (configurações)
  const selectTema = document.getElementById('select-tema');
  if (selectTema) {
    selectTema.value = savedTheme;
    selectTema.addEventListener('change', (e) => {
      setTheme(e.target.value);
    });
  }

  // Seletor de modo claro/escuro (configurações)
  const selectModo = document.getElementById('select-modo');
  if (selectModo) {
    selectModo.value = savedMode;
    selectModo.addEventListener('change', (e) => {
      if (e.target.value !== savedMode) {
        toggleMode();
      }
    });
  }

  // Botões de toggle dark/light (header e settings)
  const btnHeader = document.getElementById('btn-theme-toggle');
  const btnSettings = document.getElementById('btn-theme-toggle-settings');
  const toggleFn = () => toggleMode();

  if (btnHeader) btnHeader.addEventListener('click', toggleFn);
  if (btnSettings) btnSettings.addEventListener('click', toggleFn);

  // Atualiza ícones dos botões
  updateThemeIcons(savedMode);
}

export function setTheme(themeName) {
  document.documentElement.setAttribute('data-theme', themeName);
  localStorage.setItem('briqueos-lite-theme-name', themeName);

  // Atualiza select de tema (configurações)
  const selectTema = document.getElementById('select-tema');
  if (selectTema) selectTema.value = themeName;
}

export function updateModoSelect(mode) {
  const selectModo = document.getElementById('select-modo');
  if (selectModo) selectModo.value = mode;
}

export function toggleMode() {
  const currentMode = document.documentElement.getAttribute('data-mode') || 'dark';
  const newMode = currentMode === 'dark' ? 'light' : 'dark';

  document.documentElement.setAttribute('data-mode', newMode);
  localStorage.setItem('briqueos-lite-theme-mode', newMode);

  updateThemeIcons(newMode);
  updateModoSelect(newMode);
}

export function updateThemeIcons(mode) {
  // Os ícones são controlados via CSS [data-mode="light"]
  // Mas podemos forçar se necessário
  document.documentElement.setAttribute('data-mode', mode);
}