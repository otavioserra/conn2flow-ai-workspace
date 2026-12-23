#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const server_js_1 = require("./server.js");
const gitNotices_js_1 = require("./tools/gitNotices.js");
const server = new server_js_1.McpServer({ gitNotices: (0, gitNotices_js_1.resolveGitNoticeConfig)() ?? undefined });
server.startStdio();
