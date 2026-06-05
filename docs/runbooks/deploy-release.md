# 发版与部署

<!-- SUMMARY {"category":"ops","type":"runbook","status":"completed","summary":"Sandtable npm 发版和部署标准操作流程","tags":["ops","deploy","npm","ci-cd"]} -->

## npm 发版 SOP

每次功能改动后必须走全流程：

1. **记** — `sandtable event-log` 记录本次优化点
2. **审** — 检查 INSTALL.md 是否需同步更新
3. **提** — `git add` + `git commit`
4. **发** — `npm version patch` + `npm publish`

## 版本号规则

| 命令 | 示例 | 适用场景 |
|------|------|---------|
| `npm version patch` | 1.0.1 → 1.0.2 | 向下兼容的 bug 修复/小改动 |
| `npm version minor` | 1.0.2 → 1.1.0 | 新功能，向下兼容 |
| `npm version major` | 1.1.0 → 2.0.0 | breaking change |

## 判断是否需要发版

| 改动类型 | 发版？ |
|---------|:---:|
| CLI 命令新增/变更 | 必须 |
| 默认参数/端口变更 | 必须 |
| server.js / build.js 逻辑改动 | 必须 |
| dashboard UI 改动 | 必须 |
| 文档/注释/README 更新 | 不发 |

## 部署验证

发版后在本地测试项目安装新包验证：
```bash
npm install -g sandtable
cd <test-project>
sandtable init --apply
sandtable align --apply
sandtable build
sandtable serve
```
