import { salesReportStyles } from "../../components/software/printStyles.js";
import { currencyInWords } from "../../components/software/printMoney.js";
const encoder = new TextEncoder();
const xml = value => String(value ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/[<>&"]/g, char => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;", '"':"&quot;" })[char]);

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),10000);
}

const crcTable = Array.from({ length:256 },(_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});

function zip(parts) {
  const local = [], central = [];
  let offset = 0, directorySize = 0;
  for (const [path,body] of Object.entries(parts)) {
    const name = encoder.encode(path), bytes = encoder.encode(body);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = new DataView(new ArrayBuffer(30 + name.length)), directory = new DataView(new ArrayBuffer(46 + name.length));
    const set = (view, entries, short = false) => entries.forEach(([index,value]) => short ? view.setUint16(index,value,true) : view.setUint32(index,value,true));
    set(header,[[0,0x04034b50],[14,crc],[18,bytes.length],[22,bytes.length]]);
    set(header,[[4,20],[26,name.length]],true);
    set(directory,[[0,0x02014b50],[16,crc],[20,bytes.length],[24,bytes.length],[42,offset]]);
    set(directory,[[4,20],[6,20],[28,name.length]],true);
    new Uint8Array(header.buffer).set(name,30);
    new Uint8Array(directory.buffer).set(name,46);
    local.push(header.buffer,bytes);
    central.push(directory.buffer);
    offset += header.byteLength + bytes.byteLength;
    directorySize += directory.byteLength;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,central.length,true);
  end.setUint16(10,central.length,true);
  end.setUint32(12,directorySize,true);
  end.setUint32(16,offset,true);
  return new Blob([...local,...central,end.buffer],{ type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function exportSalesExcel(report) {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const docRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const rel = "http://schemas.openxmlformats.org/package/2006/relationships";
  function columnName(index) {
    let name="";
    for (let n=index+1;n>0;n=Math.floor((n-1)/26)) name=String.fromCharCode(65+(n-1)%26)+name;
    return name;
  }
  const rows = [[report.title],report.columns,...report.rows].map((row,rowIndex) =>
    `<row r="${rowIndex+1}">${row.map((value,index) => {
      const cell=columnName(index)+(rowIndex+1);
      return typeof value === "number" && Number.isFinite(value) ? `<c r="${cell}"><v>${value}</v></c>` :
        `<c r="${cell}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
    }).join("")}</row>`).join("");
  const parts = {
    "[Content_Types].xml":`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels":`<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${docRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":`<workbook xmlns="${ns}" xmlns:r="${docRel}"><sheets><sheet name="Sales and Commission" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":`<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${docRel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml":`<worksheet xmlns="${ns}"><sheetData>${rows}</sheetData></worksheet>`
  };
  download(zip(parts),"sales-commission.xlsx");
}

function salesAmountWords(report, row, index) {
  const isAmount = report.columns[index].includes("(₹)") ||
    (report.moneyField && index === 1 && row[0] === report.moneyField);
  return isAmount ? currencyInWords(row[index]) : "";
}

export function printSalesReport(report) {
  const popup = window.open("","_blank","width=1050,height=780");
  if (!popup) throw new Error("Allow pop-ups to print this report.");
  const row = (fields, tag) => `<tr>${fields.map((value, index) => {
    const words = tag === "td" ? salesAmountWords(report, fields, index) : "";
    return `<${tag}>${xml(value)}${words ? `<small class="amount-in-words">${xml(words)}</small>` : ""}</${tag}>`;
  }).join("")}</tr>`;
  popup.document.write(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${xml(report.title)}</title>
    <style>${salesReportStyles}</style><h1>${xml(report.title)}</h1>
    <p>Jigyasa Group Of Companies</p><table><thead>${row(report.columns,"th")}</thead><tbody>${report.rows.map(item=>row(item,"td")).join("")}</tbody></table></html>`);
  popup.document.close();
  popup.focus();
  popup.print();
}

function paint(context, value, x, y, width) {
  const clean = String(value ?? "").replace(/\s+/g," ");
  if (context.measureText(clean).width <= width) { context.fillText(clean,x,y); return; }
  let length = clean.length;
  while (length && context.measureText(clean.slice(0,length)+"…").width > width) length--;
  context.fillText(clean.slice(0,length)+"…",x,y);
}

function wrapAmountWords(context, words, width) {
  if (!words) return [];
  const lines = [];
  let line = "";
  for (const word of words.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return [...lines, line];
}

export async function exportSalesPdf(report, filename = "sales-commission.pdf") {
  const pages = [];
  const canvas = document.createElement("canvas");
  canvas.width = 1684; canvas.height = 1190;
  const ctx = canvas.getContext("2d");
  const width = (canvas.width-100) / Math.max(report.columns.length,1);
  const wordsFont = "14px Arial";
  const firstRow = 174, bottom = 1140, lineHeight = 17;
  const pageRows = [[]];
  let top = firstRow;
  ctx.font = wordsFont;
  for (const row of report.rows) {
    const words = row.map((_, index) => wrapAmountWords(ctx, salesAmountWords(report, row, index), width - 12));
    const height = 34 + Math.max(0, ...words.map(lines => lines.length)) * lineHeight;
    if (top + height > bottom) {
      pageRows.push([]);
      top = firstRow;
    }
    pageRows.at(-1).push({ row, words, top, height });
    top += height;
  }
  const count = pageRows.length;
  for (let page = 0; page < count; page++) {
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#093b24"; ctx.font="bold 38px Arial";
    paint(ctx,report.title,50,73,canvas.width-100);
    ctx.font="22px Arial"; ctx.fillText("Jigyasa Group Of Companies",50,112);
    ctx.fillStyle = "#e8f2e9"; ctx.fillRect(50,134,canvas.width-100,32);
    ctx.fillStyle = "#172b22"; ctx.font = "bold 17px Arial";
    report.columns.forEach((value,index) => paint(ctx,value,56+index*width,158,width-12));
    for (const { row, words, top, height } of pageRows[page]) {
      ctx.fillStyle = "#f9fbf9"; ctx.fillRect(50,top,canvas.width-100,height-2);
      ctx.fillStyle = "#172b22"; ctx.font = "17px Arial";
      row.forEach((value,index) => paint(ctx,value,56+index*width,top+24,width-12));
      ctx.font = wordsFont;
      words.forEach((lines,index) => lines.forEach((line,lineIndex) => {
        ctx.fillText(line,56+index*width,top+24+(lineIndex+1)*lineHeight);
      }));
    }
    ctx.font="20px Arial"; ctx.fillText(`Page ${page+1} of ${count}`,50,1158);
    const image = await new Promise(resolve => canvas.toBlob(resolve,"image/jpeg",.90));
    if (!image) throw new Error("The PDF image could not be generated.");
    pages.push(new Uint8Array(await image.arrayBuffer()));
  }
  const pieces = [], offsets = [0]; let position = 0;
  const add = value => { const bytes = typeof value === "string" ? encoder.encode(value) : value; pieces.push(bytes); position+=bytes.length; };
  const object = (id, body) => { offsets[id]=position; add(`${id} 0 obj\n`); body(); add("\nendobj\n"); };
  add("%PDF-1.4\n");
  object(1,()=>add("<< /Type /Catalog /Pages 2 0 R >>"));
  object(2,()=>add(`<< /Type /Pages /Kids [${pages.map((_,i)=>`${3+i*3} 0 R`).join(" ")}] /Count ${pages.length} >>`));
  pages.forEach((bytes,i)=>{
    const id=3+i*3, command="q\n842 0 0 595 0 0 cm\n/Im Do\nQ\n";
    object(id,()=>add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`));
    object(id+1,()=>{ add(`<< /Type /XObject /Subtype /Image /Width 1684 /Height 1190 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); add(bytes); add("\nendstream"); });
    object(id+2,()=>add(`<< /Length ${command.length} >>\nstream\n${command}endstream`));
  });
  const start=position;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(offset=>String(offset).padStart(10,"0")+" 00000 n \n").join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  download(new Blob(pieces,{ type:"application/pdf" }),filename);
}
