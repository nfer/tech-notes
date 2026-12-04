# 认识 JWT 配套实验

概念见 [认识 JWT](../../../wiki/docs/jwt/structure.md)，代码、逐步操作与输出解释见 [认识 JWT 实验](../../../wiki/docs/jwt/structure-lab.md)。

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

## 自动验证与整组输出

```bash
# 结构实验与分步入口：29 项测试
node --test structure/*.test.mjs

# 结构测试与原有请求检查：29 项测试 + 15 项请求检查
pnpm test

# 整组场景的简短结果列表
pnpm run observe -- structure

# 整组场景的完整 JSON 结果
pnpm run observe -- structure --json
```

`walkthrough.mjs` 是分步操作代码；`scenarios.mjs` 是整组场景。各自的测试文件表达预期，测试样例位于 `fixtures.mjs`。原有四个结构脚本仍可直接执行。
