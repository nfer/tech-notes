# 认识 JWT 配套实验

概念见 [认识 JWT](../../../wiki/docs/jwt/structure.md)，代码、逐步操作与输出解释见 [认识 JWT 实验](../../../wiki/docs/jwt/lab/structure.md)。

## 准备

使用 Node.js 22 和 pnpm 12.23.0，在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 分步运行

在 `lab/jwt/` 执行，每个命令独立运行：

| 操作 | 命令 |
| --- | --- |
| 生成一枚令牌 | `node structure/walkthrough.mjs issue` |
| 拆开令牌读取内容 | `node structure/walkthrough.mjs decode` |
| 对原令牌验签 | `node structure/walkthrough.mjs verify` |
| 修改角色，再次验签 | `node structure/walkthrough.mjs tamper` |
| 只改变 JSON 排版 | `node structure/walkthrough.mjs reformat` |
| 比较两种密钥的能力 | `node structure/walkthrough.mjs keys` |

## 整组运行与结果检查

```bash
# 整组场景的简短结果列表
pnpm run observe -- structure

# 整组场景的完整 JSON 结果
pnpm run observe -- structure --json
```

分步命令和整组命令执行时会检查实验结果；结果不符合预期时，命令以非零退出码结束。
