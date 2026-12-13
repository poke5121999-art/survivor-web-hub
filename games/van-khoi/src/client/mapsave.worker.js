// Map pages to PNG Blobs off the main thread (MapTiles.serialize in hud.js). The page canvas comes as an ImageBitmap
// (a GPU-side copy, no readback on the main thread); here it is drawn, read back and encoded. Done on the main thread
// (toDataURL, then toBlob) the readback cost 4-8 ms and the encode 7 ms idle tasks per page every 30 s, enough to make
// a 33 ms frame while flying at 30 m/s.
self.onmessage = async e => {
  const { id, bmp } = e.data;
  try {
    const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close();
    const blob = await c.convertToBlob({ type: 'image/png' });
    postMessage({ id, blob });   // the Blob itself: a data URL string landed megabytes in the page's heap per save
  } catch (err) { postMessage({ id, url: null, err: String(err && err.message || err) }); }
};
