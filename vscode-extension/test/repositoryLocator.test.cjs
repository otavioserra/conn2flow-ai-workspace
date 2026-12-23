require('./support/processGuard.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const {
  buildRepositoryRootCandidates,
  inferScopeIdFromWorkspace
} = require('../out/repositoryLocator.js');

test('não usa a raiz do Core como primeiro candidato do AI Workspace', () => {
  const core = path.resolve('C:/repos/conn2flow');
  const candidates = buildRepositoryRootCandidates([core], 'conn2flow-ai-workspace');

  assert.equal(candidates[0], path.resolve('C:/repos/conn2flow-ai-workspace'));
  assert.ok(!candidates.includes(path.resolve('C:/repos/conn2flow')));
});

test('resolve raízes irmãs sem retornar o workspace de outro repositório', () => {
  const roots = buildRepositoryRootCandidates(['C:/repos/conn2flow'], 'conn2flow-ai-workspace');
  assert.equal(roots[0], path.resolve('C:/repos/conn2flow-ai-workspace'));
  assert.ok(!roots.includes(path.resolve('C:/repos/conn2flow')));
});

test('usa a raiz do workspace atual somente quando o nome do repositório coincide', () => {
  const aiWorkspace = path.resolve('C:/repos/conn2flow-ai-workspace');
  const candidates = buildRepositoryRootCandidates([aiWorkspace], 'conn2flow-ai-workspace');

  assert.equal(candidates[0], path.resolve('C:/repos/conn2flow-ai-workspace'));
});

test('infere o escopo inicial pelo repositório aberto', () => {
  assert.equal(inferScopeIdFromWorkspace(['C:/repos/conn2flow-ai-workspace']), 'ai-workspace');
  assert.equal(inferScopeIdFromWorkspace(['C:/repos/conn2flow']), 'core');
});
