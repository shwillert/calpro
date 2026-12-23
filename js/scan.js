// Camera barcode reading with ZXing (iOS Safari has no built-in BarcodeDetector).
export async function startScanner(video, onCode) {
  const hints = new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS, ['EAN_13', 'EAN_8', 'UPC_A', 'UPC_E'].map(f => ZXing.BarcodeFormat[f])]]);
  const reader = new ZXing.BrowserMultiFormatReader(hints);
  let done = false;
  await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, result => {
    if (result && !done) { done = true; reader.reset(); onCode(result.getText()); }
  });
  return () => { done = true; reader.reset(); };
}
export async function lookup(code) {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,serving_quantity`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Food database error ' + res.status);
  const data = await res.json();
  return data.status === 1 ? data.product : null;
}
