#!/usr/bin/env node

import { McpServer } from './server.js';
import { resolveGitNoticeConfig } from './tools/gitNotices.js';

const server = new McpServer({ gitNotices: resolveGitNoticeConfig() ?? undefined });
server.startStdio();
