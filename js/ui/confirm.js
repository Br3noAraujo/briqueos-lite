/**
 * Confirmation Dialog
 */
import { State } from '../core/state.js';
import { Modal } from './modal.js';
import { Toast } from './toast.js';

export const Confirm = {
  show(message, onConfirm) {
    document.getElementById('confirm-message').textContent = message;
    State.confirmCallback = onConfirm;
    Modal.open('modal-confirm');
  }
};

// Listeners para botões de confirmação
document.getElementById('btn-ok-confirm').addEventListener('click', () => {
  if (State.confirmCallback) State.confirmCallback();
  Modal.close('modal-confirm');
  State.confirmCallback = null;
});

document.getElementById('btn-cancel-confirm').addEventListener('click', () => {
  Modal.close('modal-confirm');
  State.confirmCallback = null;
});

// Estorno Dialog
document.getElementById('btn-confirm-estorno').addEventListener('click', async () => {
  const motivo = document.getElementById('estorno-motivo').value.trim();
  if (!motivo) {
    Toast.error('Informe o motivo do estorno');
    return;
  }
  if (State.estornoTarget) {
    // Import Financeiro dinamicamente para evitar dependência circular
    const { Financeiro } = await import('../models/financeiro.js');
    await Financeiro.estornar(State.estornoTarget, motivo);
    State.estornoTarget = null;
    Modal.close('modal-estorno');
    document.getElementById('estorno-motivo').value = '';
    // Re-render
    const { renderDashboard } = await import('../views/dashboard.js');
    const { renderFinanceiro } = await import('../views/financeiro.js');
    renderDashboard();
    renderFinanceiro();
  }
});

document.getElementById('btn-cancel-estorno').addEventListener('click', () => {
  State.estornoTarget = null;
  Modal.close('modal-estorno');
  document.getElementById('estorno-motivo').value = '';
});