const test = require('node:test');
const assert = require('node:assert/strict');

const { contentBox, inkBox, tidyCells } = require('../../tools/lib/grid-tidy');

/**
 * Straightening a sheet the image model did not line up: the margin around
 * the outside, and the poses that drift within their cells.
 */

function blankImage(width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

/** Paint an opaque rectangle, the stand-in for a drawn pose. */
function fill(image, x0, y0, width, height, alpha = 255) {
  for (let y = y0; y < y0 + height; y += 1) {
    for (let x = x0; x < x0 + width; x += 1) {
      const i = (y * image.width + x) * 4;
      image.data[i] = 30;
      image.data[i + 1] = 30;
      image.data[i + 2] = 30;
      image.data[i + 3] = alpha;
    }
  }
}

test('a pose drawn off-centre is slid to the middle of its cell', () => {
  // Two 100 px cells side by side, each with a 40 px pose pushed left.
  const image = blankImage(200, 100);
  fill(image, 5, 30, 40, 40);
  fill(image, 110, 30, 40, 40);

  const result = tidyCells(image, 2, 1);
  assert.equal(result.moved, 2);
  assert.equal(result.cleared, 0);

  for (const cell of [0, 1]) {
    const box = inkBox(image, cell * 100, 0, 100, 100);
    const centre = (box.left + box.right + 1) / 2;
    assert.ok(
      Math.abs(centre - (cell * 100 + 50)) <= 1,
      `cell ${cell} should be centred, its middle is at ${centre}`,
    );
    assert.equal(box.right - box.left, 39, 'and it must not be stretched or resized');
  }
});

test('a sliver left over from the frame next door is thrown away', () => {
  const image = blankImage(200, 100);
  fill(image, 30, 30, 40, 40); // a real pose
  fill(image, 102, 20, 3, 60); // a thin tail that leaked into the next cell

  const result = tidyCells(image, 2, 1);

  assert.equal(result.cleared, 1, 'the sliver goes');
  assert.equal(inkBox(image, 100, 0, 100, 100), null, 'leaving the cell empty');
  assert.ok(inkBox(image, 0, 0, 100, 100), 'and the real pose stays');
});

test('a pose that already fills its cell is left alone', () => {
  const image = blankImage(100, 100);
  fill(image, 0, 0, 100, 100);

  const result = tidyCells(image, 1, 1);
  assert.deepEqual(result, { moved: 0, cleared: 0 });
});

test('the border around the artwork is measured, and ignored when there is none', () => {
  const withMargin = blankImage(200, 200);
  fill(withMargin, 20, 30, 120, 100);

  const box = contentBox(withMargin);
  assert.deepEqual(
    { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
    { left: 20, top: 30, right: 139, bottom: 129 },
  );

  const edgeToEdge = blankImage(200, 200);
  fill(edgeToEdge, 0, 0, 200, 200);
  assert.equal(contentBox(edgeToEdge), null, 'a full picture has no border to cut');

  assert.equal(contentBox(blankImage(50, 50)), null, 'and an empty one has nothing at all');
});

test('nothing is lost when a pose is moved', () => {
  const image = blankImage(200, 100);
  fill(image, 5, 30, 40, 40);

  const before = image.data.filter((_, index) => index % 4 === 3 && image.data[index] > 0).length;
  tidyCells(image, 2, 1);
  const after = image.data.filter((_, index) => index % 4 === 3 && image.data[index] > 0).length;

  assert.equal(after, before, 'the same number of painted pixels, just somewhere else');
});
