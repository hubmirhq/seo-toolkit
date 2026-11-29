import { toCsv } from '../tools/csv.mjs';

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function action(label, onClick) {
  const button = element('button', label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

export function link(label, href) {
  const anchor = element('a', label);
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}

export function block(label, collapsed = false) {
  const wrapper = element(collapsed ? 'details' : 'section');
  wrapper.append(element(collapsed ? 'summary' : 'h2', label));
  return wrapper;
}

export function table(columns, rows, empty = 'None found.', numberColumns = []) {
  if (!rows.length) return element('p', empty, 'note');
  const wrapper = element('div', undefined, 'rows');
  const grid = element('table');
  const header = grid.createTHead().insertRow();
  columns.forEach((column, index) => {
    const heading = element('th', column, numberColumns.includes(index) ? 'number' : undefined);
    heading.scope = 'col';
    header.append(heading);
  });
  const body = grid.createTBody();
  for (const values of rows.slice(0, 50)) {
    const row = body.insertRow();
    values.forEach((value, index) => row.append(element('td', value ?? '—', numberColumns.includes(index) ? 'number' : undefined)));
  }
  wrapper.append(grid);
  if (rows.length > 50) wrapper.append(element('p', `Showing the first 50 of ${rows.length} collected rows.`, 'note'));
  return wrapper;
}

export function downloadCsv(name, columns, rows) {
  const file = new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' });
  const address = URL.createObjectURL(file);
  const link = element('a');
  link.href = address;
  link.download = name + '.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(address), 1500);
}
