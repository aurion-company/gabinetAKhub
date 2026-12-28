import { normalizePhoneE164 } from './phone.mjs';

const PHONE_HEADERS = ['telefone', 'celular', 'phone', 'whatsapp', 'numero', 'fone', 'mobile'];

const headerKey = (value) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer); // CSV salvo pelo Excel no Windows
  }
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, '');
  const count = (d) => firstLine.split(d).length;
  return [';', '\t'].reduce((best, d) => (count(d) > count(best) ? d : best), ',');
}

function parseRows(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const endRow = () => {
    row.push(field);
    if (row.length > 1 || row[0].trim()) rows.push(row);
    row = [];
    field = '';
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n') endRow();
    else if (char !== '\r') field += char;
  }
  if (field || row.length) endRow();
  return rows;
}

export function readPhonesFromCsv(buffer, { column } = {}) {
  const text = decode(buffer).replace(/^\ufeff/, '');
  const rows = parseRows(text, detectDelimiter(text));
  if (!rows.length) return { phones: [] };

  const headers = rows[0].map(headerKey);
  let index = column
    ? headers.indexOf(headerKey(column))
    : headers.findIndex((h) => PHONE_HEADERS.some((name) => h.includes(name)));
  let body = rows.slice(1);

  if (index === -1 && !column) {
    index = rows[0].findIndex((cell) => normalizePhoneE164(cell).ok);
    body = rows; // sem cabeçalho: a primeira linha já é um contato
  }
  if (index === -1) {
    throw new Error(`Não encontrei a coluna de telefone. Colunas do arquivo: ${rows[0].length}. Use --coluna.`);
  }
  return { phones: body.map((r) => (r[index] ?? '').trim()) };
}
