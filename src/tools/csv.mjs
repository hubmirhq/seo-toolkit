export function toCsv(columns, rows) {
  const cell = value => {
    let text = String(value ?? '');
    // Spreadsheet applications may ignore leading whitespace or control characters.
    if (/^[\s\u0000-\u001f\u007f\ufeff]*[=+\-@＝＋－＠]/u.test(text) || /^[\t\r\n]/.test(text)) {
      text = "'" + text;
    }
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return [columns, ...rows].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
