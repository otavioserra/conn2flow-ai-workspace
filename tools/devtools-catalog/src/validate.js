'use strict';
// Validação do contrato mínimo home-actions/1 sem dependências externas.
// Consumidores devem ignorar campos desconhecidos e avisar em versão incompatível.

const SUPPORTED_SCHEMA = 'home-actions/1';
const REQUIRED_ACTION_FIELDS = ['id', 'label', 'area', 'effect', 'editorRequired', 'confirmation', 'available'];
const EFFECTS = ['read', 'local', 'remote', 'unknown'];

function validateCatalog(catalog) {
  const errors = [];
  const warnings = [];
  if (!catalog || typeof catalog !== 'object') return { valid: false, errors: ['catálogo não é objeto'], warnings };
  if (catalog.schema !== SUPPORTED_SCHEMA) {
    const major = typeof catalog.schema === 'string' ? catalog.schema.split('/')[0] : null;
    if (major === 'home-actions') warnings.push(`versão de esquema incompatível: ${catalog.schema}`);
    else errors.push(`esquema desconhecido: ${String(catalog.schema)}`);
  }
  if (typeof catalog.version !== 'string' || !/^\d+\.\d+\.\d+/.test(catalog.version)) errors.push('version ausente ou fora de semver');
  if (!Array.isArray(catalog.actions)) errors.push('actions ausente');
  const ids = new Set();
  (Array.isArray(catalog.actions) ? catalog.actions : []).forEach((action, i) => {
    for (const field of REQUIRED_ACTION_FIELDS) if (!action || action[field] === undefined) errors.push(`actions[${i}].${field} ausente`);
    if (!action) return;
    if (!EFFECTS.includes(action.effect)) errors.push(`actions[${i}].effect inválido`);
    for (const flag of ['editorRequired', 'confirmation', 'available']) {
      if (action[flag] !== undefined && typeof action[flag] !== 'boolean') errors.push(`actions[${i}].${flag} não booleano`);
    }
    if (ids.has(action.id)) errors.push(`actions[${i}].id duplicado: ${action.id}`);
    ids.add(action.id);
    if (action.available === true && (action.effect === 'unknown' || action.editorRequired === true)) {
      errors.push(`actions[${i}] disponível com efeito desconhecido ou dependente do editor`);
    }
    if (action.available === true && action.reuseBasis !== undefined && action.reuseBasis !== 'data-read') {
      errors.push(`actions[${i}] disponível sem equivalente de leitura de dados (${action.reuseBasis})`);
    }
    if ((action.effect === 'remote' || action.effect === 'unknown') && action.confirmation !== true) {
      errors.push(`actions[${i}] remoto/desconhecido sem confirmação`);
    }
  });
  return { valid: errors.length === 0, errors, warnings };
}

module.exports = { validateCatalog, SUPPORTED_SCHEMA, REQUIRED_ACTION_FIELDS, EFFECTS };
