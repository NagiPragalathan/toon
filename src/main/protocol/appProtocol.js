const path = require('node:path');
const { protocol, net } = require('electron');
const { pathToFileURL } = require('node:url');
const { APP_PROTOCOL } = require('../../shared/constants');
const { resolveInside } = require('../util/safePath');
const { appRoot } = require('../util/paths');
const { createLogger } = require('../util/logger');

const log = createLogger('protocol');

/**
 * Serves the overlay page from `app://toon/...` instead of file://.
 *
 * Two reasons: a file:// page has a null origin, which blocks ES modules and
 * makes a Content-Security-Policy meaningless, and a real origin lets us lock
 * the page down to exactly these two schemes.
 */
function handleAppProtocol() {
  const rendererRoot = path.join(appRoot(), 'src', 'renderer');
  const assetsRoot = path.join(appRoot(), 'assets');
  const toolsRoot = path.join(appRoot(), 'tools');

  protocol.handle(APP_PROTOCOL, async (request) => {
    try {
      const url = new URL(request.url);
      const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname);

      // Two folders outside the renderer are reachable by name: the bundled
      // art (the cursor images) and tools/, which holds the prompt data the
      // creator window and Sprite Studio share.
      let root = rendererRoot;
      let inner = relative;
      if (relative.startsWith('/assets/')) {
        root = assetsRoot;
        inner = relative.slice('/assets'.length);
      } else if (relative.startsWith('/tools/')) {
        root = toolsRoot;
        inner = relative.slice('/tools'.length);
      }

      const filePath = resolveInside(root, inner);
      if (!filePath) {
        log.warn('blocked path traversal attempt:', request.url);
        return new Response('forbidden', { status: 403 });
      }
      return await net.fetch(pathToFileURL(filePath).toString());
    } catch (error) {
      log.error('failed to serve', request.url, error.message);
      return new Response('not found', { status: 404 });
    }
  });
}

module.exports = { handleAppProtocol };
