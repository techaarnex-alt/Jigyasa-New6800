// Keeps a printed document on one A4 page. Its page margin is its own padding. When long
// details make it taller than the page, it is made evenly smaller so that nothing overlaps.
const pageHeight = (297 / 25.4) * 96 - 4;

export function fitOnePage(sheet) {
  for (let scale = 1; scale > 0.5 && sheet.getBoundingClientRect().height > pageHeight; scale -= 0.02) {
    sheet.style.zoom = scale;
    sheet.style.width = `${210 / scale}mm`;
  }
}
