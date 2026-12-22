// Điền biến vào câu thoại: {name}, {xung}, {Xung}, {groom}, {bride}.
import wedding from '../data/wedding.json';
import { getGuest } from '../state.js';

const capitalize = (text) => text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);

export function fillTemplate(text) {
  const { name, honorific } = getGuest();
  const values = {
    name,
    xung: honorific,
    Xung: capitalize(honorific),
    groom: wedding.groom.name,
    bride: wedding.bride.name,
  };
  return text
    .replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match)
    .replace(/[ \t]{2,}/g, ' ') // {name} rỗng thì không để lại 2 dấu cách
    .replace(/ +([!?.,…])/g, '$1') // "Chào bạn !" → "Chào bạn!"
    .trim();
}
