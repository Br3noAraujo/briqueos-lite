/**
 * Modal Manager
 */
export const Modal = {
  overlay: null,
  modals: {},

  init() {
    this.overlay = document.getElementById('modal-overlay');
    document.querySelectorAll('.modal').forEach(m => {
      this.modals[m.id] = m;
      // Close buttons
      m.querySelectorAll('.btn-close, .btn-cancel').forEach(btn => {
        btn.addEventListener('click', () => this.close(m.id));
      });
    });
    this.overlay.addEventListener('click', () => this.closeAll());
  },

  open(id) {
    const modal = this.modals[id];
    if (!modal) return;
    this.overlay.classList.add('active');
    modal.classList.add('active');
    // Evitar scroll da página de fundo
    document.documentElement.classList.add('modal-open');
    document.body.classList.add('modal-open');
    // Fechar drawer lateral se estiver aberto
    const navTabs = document.getElementById('nav-tabs');
    if (navTabs) navTabs.classList.remove('open');
    const navOverlay = document.getElementById('nav-overlay');
    if (navOverlay) navOverlay.classList.remove('visible');
    const hamburger = document.getElementById('nav-hamburger');
    if (hamburger) {
      hamburger.classList.remove('active');
      hamburger.setAttribute('aria-expanded', 'false');
      hamburger.setAttribute('aria-label', 'Abrir menu');
    }
    // Focus first input
    setTimeout(() => {
      const input = modal.querySelector('input, select, textarea');
      if (input) input.focus();
    }, 50);
    // Trap focus
    modal._focusTrap = this._trapFocus.bind(this, modal);
    document.addEventListener('keydown', modal._focusTrap);
  },

  close(id) {
    const modal = this.modals[id];
    if (!modal) return;
    modal.classList.remove('active');
    // Remover classe modal-open se não houver mais modais abertos
    const anyOpen = document.querySelectorAll('.modal.active').length > 0;
    if (!anyOpen) {
      this.overlay.classList.remove('active');
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');
    }
    if (modal._focusTrap) {
      document.removeEventListener('keydown', modal._focusTrap);
    }
    // Reset forms
    const form = modal.querySelector('form');
    if (form) form.reset();
  },

  closeAll() {
    Object.keys(this.modals).forEach(id => this.close(id));
  },

  _trapFocus(modal, e) {
    if (e.key !== 'Tab') return;
    const focusable = modal.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
};