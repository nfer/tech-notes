# JWT 配套实验

先读 [JWT](../../wiki/docs/jwt/index.md)，再从 [配套实验](../../wiki/docs/jwt/lab/index.md) 进入对应操作。

| 实验 | Wiki 文档 | 操作说明 |
| --- | --- | --- |
| 认识 JWT | [认识 JWT](../../wiki/docs/jwt/structure.md) | [实验步骤](structure/README.md) |
| 既有请求校验与吊销演示 | [JWT 使用边界](../../wiki/docs/jwt/usage-boundaries.md) | [操作说明](verification/README.md) |
| 公钥与密钥轮换 | [验签公钥与密钥轮换](../../wiki/docs/jwt/verification-keys.md) | [实验占位](verification-keys/README.md) |

## 运行

使用 Node.js 22 和 pnpm 12.23.0，在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
pnpm run observe -- structure
pnpm test
```

观察命令执行认识 JWT 的 13 个场景；测试命令执行结构与分步入口的 29 项测试和原有 15 项请求检查。依赖由当前目录的锁文件确定。

原有会话演示仍可在 `lab/jwt/` 执行：

```bash
node verification/sessions.mjs
```

请求检查和会话演示会自行启动本地服务并在结束后关闭。手工请求步骤见请求校验演示的操作说明。

## 目录

```text
lib/                  原有签发、解码与校验的共用代码
structure/            认识 JWT 分步操作、整组场景与测试
verification/         既有 HTTP 请求校验与令牌吊销演示
verification-keys/    公钥与密钥轮换实验占位
observe.mjs           已实现实验的观察入口
package.json          JWT 实验命令与依赖
pnpm-lock.yaml        锁定依赖版本
```
