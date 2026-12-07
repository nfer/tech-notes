# 认识 JWT 配套实验

概念见 [认识 JWT](../../../wiki/docs/jwt/structure.md)，代码、逐步操作与输出解释见 [认识 JWT 实验](../../../wiki/docs/jwt/lab/structure.md)。

## 准备

使用 Node.js 22 和 pnpm 12.23.0，在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 运行

在 `lab/jwt/` 执行：

| 操作 | 命令 |
| --- | --- |
| 生成一枚令牌 | `node structure/01-issue.mjs` |
| 拆开令牌读取内容 | `node structure/02-decode.mjs` |
| 对原令牌验签 | `node structure/03-verify.mjs` |
| 修改角色，再次验签 | `node structure/04-tamper.mjs` |
| 只改变 JSON 排版 | `node structure/05-reformat.mjs` |
| 比较两种密钥的能力 | `node structure/06-keys.mjs` |
