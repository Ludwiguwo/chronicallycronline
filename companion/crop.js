export function validCrop({ width, height }) {
  return Number.isInteger(width) && width >= 100 && width <= 1400
    && Number.isInteger(height) && height >= 18 && height <= 1000 && width * height <= 700_000;
}

export function pixels(video, crop, canvas) {
  const { x, y, width, height } = crop;
  if (!validCrop(crop) || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0
    || x + width > video.videoWidth || y + height > video.videoHeight) {
    throw new Error('Select a smaller area around only the item text and quantities.');
  }
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  context.drawImage(video, x, y, width, height, 0, 0, width, height);
  const rgba = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer);
  return { width, height, rgba };
}

export function isBlack({ rgba }) {
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] > 12 || rgba[i + 1] > 12 || rgba[i + 2] > 12) return false;
  }
  return true;
}
