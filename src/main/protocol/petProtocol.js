const { protocol, net } = require('electron');
const { pathToFileURL } = require('node:url');
const { PET_PROTOCOL } = require('../../shared/constants');
const { resolveInside } = require('../util/safePath');
const { createLogger } = require('../util/logger');

const log = createLogger('protocol');

/**
 * Serves sprite sheets to the renderer over `pet://<packId>/<file>`.
 *
 * Why not plain file:// URLs? The renderer runs sandboxed with context
 * isolation and must never be handed raw filesystem paths - especially since
 * user packs live outside the app bundle. This handler resolves a pack id
 * through the catalog and refuses anything that points outside that pack.
 */

/** @param {import('../pets/petCatalog').PetCatalog} catalog */
function handlePetProtocol(catalog) {
  protocol.handle(PET_PROTOCOL, async (request) => {
    try {
      const url = new URL(request.url);
      const packDir = catalog.dirFor(url.hostname);
      if (!packDir) {
        log.warn('unknown sprite pack requested:', url.hostname);
        return new Response('unknown sprite pack', { status: 404 });
      }

      const filePath = resolveInside(packDir, decodeURIComponent(url.pathname));
      if (!filePath) {
        log.warn('blocked path traversal attempt:', request.url);
        return new Response('forbidden', { status: 403 });
      }

      return await net.fetch(pathToFileURL(filePath).toString());
    } catch (error) {
      log.error('failed to serve', request.url, error.message);
      return new Response('sprite unavailable', { status: 500 });
    }
  });
}

module.exports = { handlePetProtocol };
