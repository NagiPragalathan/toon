const { protocol } = require('electron');
const { APP_PROTOCOL, PET_PROTOCOL } = require('../../shared/constants');
const { handleAppProtocol } = require('./appProtocol');
const { handlePetProtocol } = require('./petProtocol');

/**
 * Two custom schemes:
 *   app:// - the overlay page and its modules (read-only, inside the bundle)
 *   pet:// - sprite sheets, resolved through the pack catalog
 *
 * Both are marked standard + secure so the renderer gets a proper origin,
 * ES modules load, and a strict CSP can be enforced.
 */
function registerPrivilegedSchemes() {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_PROTOCOL,
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
    },
    {
      scheme: PET_PROTOCOL,
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
    },
  ]);
}

/** @param {import('../pets/petCatalog').PetCatalog} catalog */
function registerProtocolHandlers(catalog) {
  handleAppProtocol();
  handlePetProtocol(catalog);
}

module.exports = { registerPrivilegedSchemes, registerProtocolHandlers };
