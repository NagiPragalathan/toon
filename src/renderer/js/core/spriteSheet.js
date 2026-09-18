/**
 * A loaded sprite sheet: one image, cut into a uniform grid of frames.
 *
 * Sheets are cached per URL so ten cats share one decoded image instead of
 * ten copies in GPU memory.
 */
const cache = new Map();

export class SpriteSheet {
  /**
   * @param {object} pack normalised manifest from the main process
   */
  constructor(pack) {
    this.url = pack.sheetUrl;
    this.frameWidth = pack.frame.width;
    this.frameHeight = pack.frame.height;
    this.columns = pack.grid.columns;
    this.rows = pack.grid.rows;
    this.pixelArt = Boolean(pack.pixelArt);
    this.image = null;
  }

  /**
   * Decode the image. Rejects with a readable message so a broken pack shows
   * up in the console instead of silently drawing nothing.
   */
  async load() {
    if (cache.has(this.url)) {
      this.image = await cache.get(this.url);
      return this;
    }

    const pending = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`could not load sprite sheet ${this.url}`));
      image.src = this.url;
    });

    cache.set(this.url, pending);
    try {
      this.image = await pending;
    } catch (error) {
      cache.delete(this.url);
      throw error;
    }
    return this;
  }

  /**
   * Draw one grid cell.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} options
   * @param {number} options.row animation row
   * @param {number} options.col frame within the row
   * @param {number} options.x centre of the sprite on the canvas
   * @param {number} options.y  (the anchor is applied by the caller)
   * @param {number} options.width drawn size
   * @param {number} options.height
   * @param {boolean} options.flip mirror horizontally (pet facing left)
   */
  draw(ctx, { row, col, x, y, width, height, flip }) {
    if (!this.image) return;

    const sx = Math.min(col, this.columns - 1) * this.frameWidth;
    const sy = Math.min(row, this.rows - 1) * this.frameHeight;

    ctx.save();
    ctx.imageSmoothingEnabled = !this.pixelArt;
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(
      this.image,
      sx,
      sy,
      this.frameWidth,
      this.frameHeight,
      -width / 2,
      -height / 2,
      width,
      height,
    );
    ctx.restore();
  }
}

/** Drop cached images so reloaded sprite packs are re-read from disk. */
export function clearSheetCache() {
  cache.clear();
}
