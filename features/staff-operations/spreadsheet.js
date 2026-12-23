const utf8 = new TextDecoder();
const maxPartBytes = 4_000_000;

function openWorkbook(buffer) {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  const earliest = Math.max(0, end - 65_535);
  while (end >= earliest && (view.getUint32(end, true) !== 0x06054b50 ||
    end + 22 + view.getUint16(end + 20, true) !== buffer.byteLength)) end--;
  if (end < earliest || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) {
    throw new Error("Choose a valid, unencrypted .xlsx workbook.");
  }
  const entries = new Map(), count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error("The workbook directory is invalid.");
    const nameLength = view.getUint16(offset + 28, true);
    const next = offset + 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    if (next > end) throw new Error("The workbook directory is incomplete.");
    const name = utf8.decode(new Uint8Array(buffer, offset + 46, nameLength));
    entries.set(name, {
      local:view.getUint32(offset + 42, true), compressed:view.getUint32(offset + 20, true),
      size:view.getUint32(offset + 24, true), method:view.getUint16(offset + 10, true),
      encrypted:Boolean(view.getUint16(offset + 8, true) & 1)
    });
    offset = next;
  }
  return async function readPart(name) {
    const entry = entries.get(name);
    if (!entry) return null;
    const { local, compressed, size, method, encrypted } = entry;
    if (encrypted || size > maxPartBytes || local + 30 > end || view.getUint32(local, true) !== 0x04034b50) {
      throw new Error("The workbook contains an unsupported or oversized part.");
    }
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + compressed > end) throw new Error("The workbook is incomplete.");
    const data = new Uint8Array(buffer, start, compressed);
    let text;
    if (method === 0 && compressed === size) {
      text = utf8.decode(data);
    } else if (method === 8) {
      const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      let received = 0;
      const decoder = new TextDecoder();
      text = "";
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          received += value.byteLength;
          if (received > size || received > maxPartBytes) throw new Error("The workbook part exceeds its declared size.");
          text += decoder.decode(value, { stream:true });
        }
      } finally {
        await reader.cancel();
      }
      if (received !== size) throw new Error("The workbook part is incomplete.");
      text += decoder.decode();
    } else {
      throw new Error("The workbook uses unsupported compression.");
    }
    if (/<!DOCTYPE/i.test(text)) throw new Error("The workbook contains unsupported XML.");
    const document = new DOMParser().parseFromString(text, "application/xml");
    if (document.getElementsByTagName("parsererror").length) throw new Error("A workbook sheet is malformed.");
    return document;
  };
}

const elements = (node, name) => [...(node?.getElementsByTagNameNS("*", name) || [])];

export async function readOperationsWorkbook(file) {
  const readPart = openWorkbook(await file.arrayBuffer());
  const [workbook, relations, strings] = await Promise.all([
    readPart("xl/workbook.xml"), readPart("xl/_rels/workbook.xml.rels"), readPart("xl/sharedStrings.xml")
  ]);
  const sheet = elements(workbook,"sheet")[0];
  const relationId = sheet?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || sheet?.getAttribute("r:id");
  const relation = elements(relations, "Relationship").find(item => item.getAttribute("Id") === relationId);
  const location = relation?.getAttribute("Target");
  if (!location || relation.getAttribute("TargetMode") === "External") throw new Error("The workbook does not contain a readable first sheet.");
  const target = new URL(location, "https://workbook.invalid/xl/workbook.xml");
  if (target.origin !== "https://workbook.invalid" || !target.pathname.startsWith("/xl/worksheets/")) throw new Error("The workbook sheet path is invalid.");
  const data = await readPart(target.pathname.slice(1));
  const sheetData = elements(data,"sheetData")[0];
  const sharedStrings = elements(strings,"si").map(item => elements(item,"t").map(text => text.textContent).join(""));
  const date1904 = elements(workbook,"workbookPr")[0]?.getAttribute("date1904");
  const excelStart = ["1", "true"].includes(date1904) ? Date.UTC(1904,0,1) : Date.UTC(1899,11,30);
  const rows = elements(sheetData,"row").map(row => elements(row,"c").map(cell => {
    const type = cell.getAttribute("t");
    const column = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
    const value = elements(cell,"v")[0]?.textContent || "";
    let text = value;
    if (type === "s") text = sharedStrings[Number(value)] || "";
    if (type === "inlineStr") text = elements(cell,"t").map(item => item.textContent).join("");
    return { column, text:text.trim(), numeric:!type || type === "n" };
  }).filter(cell => cell.column && cell.text)).filter(row => row.length);
  const [head,...body] = rows;
  const headers = (head || []).map(cell => cell.text.toLowerCase().replace(/\s+/g,"_"));
  if (!headers.includes("name") || new Set(headers).size !== headers.length || !body.length || body.length > 200) {
    throw new Error("Include a unique name column and 1–200 data rows on the first sheet.");
  }
  return body.map(row => {
    const cells = new Map(row.map(cell => [cell.column,cell]));
    return Object.fromEntries(head.map(({column},index) => {
      const header = headers[index], cell = cells.get(column);
      if (["visit_date", "follow_up"].includes(header) && cell?.numeric && /^\d{1,6}$/.test(cell.text)) {
        return [header, new Date(excelStart + Number(cell.text) * 86_400_000).toISOString().slice(0,10)];
      }
      return [header, cell?.text || ""];
    }));
  });
}
