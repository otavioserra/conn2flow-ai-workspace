// Minimal JSON Schema checker for the board-v1 contract tests (REQ-167): the Hub has no schema
// dependency. It covers the keywords the contract uses and throws on any other, so a new keyword
// in schema.json can never be skipped in silence. The Python suite uses the full `jsonschema`.
const { isDeepStrictEqual } = require('node:util');

const ANNOTATIONS = new Set(['$schema', '$id', '$defs', 'title', 'description']);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const TYPES = {
  null: (v) => v === null, boolean: (v) => typeof v === 'boolean', string: (v) => typeof v === 'string',
  integer: Number.isInteger, array: Array.isArray, object: isObject
};

const KEYWORDS = {
  type: (names, v) => [names].flat().some((name) => TYPES[name](v)) || `is not ${names}`,
  const: (expected, v) => isDeepStrictEqual(v, expected) || 'differs from const',
  enum: (options, v) => options.some((option) => isDeepStrictEqual(v, option)) || `${JSON.stringify(v)} is not in enum`,
  pattern: (source, v) => typeof v !== 'string' || new RegExp(source, 'u').test(v) || `does not match ${source}`,
  maxLength: (max, v) => typeof v !== 'string' || [...v].length <= max || `is longer than ${max}`,
  minimum: (min, v) => typeof v !== 'number' || v >= min || `is below ${min}`,
  required: (names, v) => !isObject(v) || names.every((name) => Object.hasOwn(v, name)) || `misses one of ${names}`
};

/** Returns the list of violations, empty when `value` conforms to `schema`. */
function violations(root, value, schema = root, at = '$') {
  const out = [];
  for (const [keyword, rule] of Object.entries(schema)) {
    if (ANNOTATIONS.has(keyword)) continue;
    if (KEYWORDS[keyword]) {
      const result = KEYWORDS[keyword](rule, value);
      if (result !== true) out.push(`${at} ${result}`);
    } else if (keyword === '$ref') {
      const target = rule.replace(/^#\//, '').split('/').reduce((node, key) => node[key], root);
      out.push(...violations(root, value, target, at));
    } else if (keyword === 'oneOf') {
      const matches = rule.filter((option) => violations(root, value, option, at).length === 0).length;
      if (matches !== 1) out.push(`${at} matches ${matches} options of oneOf`);
    } else if (keyword === 'items') {
      if (Array.isArray(value)) value.forEach((item, i) => out.push(...violations(root, item, rule, `${at}[${i}]`)));
    } else if (keyword === 'properties' || keyword === 'patternProperties') {
      if (!isObject(value)) continue;
      for (const [name, child] of Object.entries(rule)) {
        const keys = keyword === 'properties' ? [name].filter((key) => Object.hasOwn(value, key))
          : Object.keys(value).filter((key) => new RegExp(name, 'u').test(key));
        for (const key of keys) out.push(...violations(root, value[key], child, `${at}.${key}`));
      }
    } else if (keyword === 'additionalProperties' && rule === false) {
      if (!isObject(value)) continue;
      for (const key of Object.keys(value)) {
        const known = Object.hasOwn(schema.properties || {}, key)
          || Object.keys(schema.patternProperties || {}).some((name) => new RegExp(name, 'u').test(key));
        if (!known) out.push(`${at}.${key} is not allowed`);
      }
    } else {
      throw new Error(`schema keyword not supported by the test checker: ${keyword}`);
    }
  }
  return out;
}

module.exports = { violations };
