// Hộp xác nhận nhỏ trong overlay (thay cho window.confirm). Trả về Promise<boolean>.
import { mountUI } from './overlay.js';

let open = false;
export const isConfirmOpen = () => open;

export function showConfirm({ message, confirmText, cancelText }) {
  return new Promise((resolve) => {
    open = true;
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';

    const card = document.createElement('div');
    card.className = 'dialog-card';
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', message);

    const text = document.createElement('p');
    text.className = 'dialog-card__text';
    text.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'dialog-card__actions';
    const makeButton = (className, label) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `ctl ctl--pill ${className}`;
      button.textContent = label;
      return button;
    };
    const cancel = makeButton('ctl--ghost', cancelText);
    const confirm = makeButton('ctl--primary', confirmText);
    actions.append(cancel, confirm);
    card.append(text, actions);
    backdrop.append(card);
    const unmount = mountUI(backdrop);

    const close = (result) => {
      document.removeEventListener('keydown', onKey, true);
      unmount();
      open = false;
      resolve(result);
    };
    const onKey = (e) => {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      close(false);
    };
    document.addEventListener('keydown', onKey, true);
    cancel.addEventListener('click', () => close(false));
    confirm.addEventListener('click', () => close(true));
    cancel.focus({ preventScroll: true }); // mặc định là "Chơi tiếp" cho an toàn
  });
}