// Điền biến vào câu thoại: {name}, {xung}, {Xung}, {groom}, {bride} (tên đầy đủ),
// {groomShort}, {brideShort} (tên gọi ngắn – Mimi dùng trong thoại: "anh Trung", "chị Thuý").
import wedding from '../data/wedding.json';
import { getGuest } from '../state.js';

const capitalize = (text) => text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);

/** shortName trong wedding.json; thiếu → chữ cuối của tên ("Đăng Trung" → "Trung"). */
const shortName = (person) => person.shortName || person.name.trim().split(/\s+/).pop();

export function fillTemplate(text) {
  const { name, honorific } = getGuest();
  const values = {
    name,
    xung: honorific,
    Xung: capitalize(honorific),
    groom: wedding.groom.name,
    bride: wedding.bride.name,
    groomShort: shortName(wedding.groom),
    brideShort: shortName(wedding.bride),
  };
  return text
    .replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match)
    .replace(/[ \t]{2,}/g, ' ') // {name} rỗng thì không để lại 2 dấu cách
    .replace(/ +([!?.,…])/g, '$1') // "Chào bạn !" → "Chào bạn!"
    .trim();
}
