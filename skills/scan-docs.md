# scan-docs — 扫描项目文档目录 (v2)

## 用途
遍历项目的 `docs/` 目录，识别所有 .md 文件，按 **主线/次要** 归类，提取摘要块和时间信息。

## v2 核心概念

### 主线元素 (primary)
所有项目通用的结构元素，默认展示：
- phase（阶段）、milestone（里程碑）、task（任务）、subtask（子任务）
- conclusion（结论/复盘）、decision（设计决策）、agent（角色定义）

### 次要元素 (secondary)
项目特有的内容元素，默认隐藏可勾选：
- journal（日志）、convention（约定）、prompt（提示词）、template（模板）、intent（意图）

### 时间信息提取
- 优先级：文件名日期 > 内容首个日期 > 文件修改时间

### 配置文件
可选 `.sandtable.json`：
- `paths`：覆盖目录到类别的映射
- `timeRules`：时间分群规则（按状态/按日期）
- `display`：显示偏好

## 调用方式
```bash
node src/cli/sandtable.js scan [projectRoot]
```

## 输出
JSON 格式的扫描结果，v2 新增字段：
- `primaryCount` / `secondaryCount`：主线/次要文件数量
- `elementTypes`：所有发现的元素类型
- 每个文件新增：`kind`（primary/secondary）、`elementType`、`date`、`dateSource`

## 下一步
运行 `build-json` skill 将扫描结果转为 data/*.json
