# 技术笔记

按主题整理：概念、结论和坑记在 Wiki 里，每个主题的实验代码单独一个目录。

| 路径 | 内容 |
| --- | --- |
| `wiki/` | 按主题组织的 Wiki（VitePress） |
| `jwt-lab/` | JWT 主题的零依赖 Node 实验，按课次组织 |

## Wiki

```bash
cd wiki
pnpm install   # 首次
pnpm dev       # 默认 http://127.0.0.1:5180/tech-notes/
```

默认端口为 5180；端口被占用时启动失败，不自动顺延。临时使用其他端口时执行 `pnpm dev --port 5182`。

本地运行要求 PATH 里有 Node.js 22 和 pnpm 12.23.0，CI 使用相同版本。

```bash
pnpm check     # 文档检查
pnpm test      # Wiki 自动测试
pnpm build     # 构建站点
```

## 课程

```bash
cd jwt-lab
node l1/01-anatomy.mjs
```

## 约定

- 概念写进 `wiki/docs/<主题>/`，实验代码放在对应的 lab 目录；课程 README 只讲步骤，概念链接到 Wiki。
- 每完成一课提交一次；commit 信息带 `l1` / `l2` 或 `docs(jwt)` 前缀。
