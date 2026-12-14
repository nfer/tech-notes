# JWT 配套实验

先读 [JWT](../../wiki/docs/jwt/index.md)，再从 [配套实验](../../wiki/docs/jwt/lab/index.md) 进入对应操作。

| 实验 | Wiki 文档 | 操作说明 |
| --- | --- | --- |
| 认识 JWT | [认识 JWT](../../wiki/docs/jwt/structure.md) | [实验步骤](structure/README.md) |
| 签发与验证 | [签发与验证](../../wiki/docs/jwt/verification.md) | [实验步骤](verification/README.md) |
| 使用边界 | [使用边界](../../wiki/docs/jwt/usage-boundaries.md) | [实验步骤](usage-boundaries/README.md) |
| header 与签名算法 | [header 与签名算法](../../wiki/docs/jwt/header.md) | [实验步骤](header/README.md) |
| claims 与校验 | [claims 与校验](../../wiki/docs/jwt/claims.md) | [实验步骤](claims/README.md) |
| 验签公钥与密钥轮换 | [验签公钥与密钥轮换](../../wiki/docs/jwt/verification-keys.md) | [实验步骤](verification-keys/README.md) |

## 运行

使用 Node.js 22 和 pnpm 12.23.0，在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
pnpm test
```

各组的运行命令见上表。`pnpm test` 执行 15 项 HTTP 请求回归检查。依赖由当前目录的锁文件确定。

原有会话演示仍可在 `lab/jwt/` 执行：

```bash
node sessions.mjs
```

请求检查和会话演示会自行启动本地服务并在结束后关闭。手工请求步骤见 [JWT 请求校验与吊销演示](http-demo.md)。

## 目录

```text
lib/                  原有签发、解码与校验的共用代码
structure/            认识 JWT 的八个独立操作脚本
verification/         签发与验证实验
usage-boundaries/     使用边界实验
header/               头部与签名算法实验
claims/               声明校验实验
verification-keys/    公钥与密钥轮换实验
http-demo.md          HTTP 请求校验与吊销演示说明
server.mjs            HTTP 鉴权演示服务
sessions.mjs          会话语义演示
test.mjs              15 项请求回归检查
package.json          JWT 实验命令与依赖
pnpm-lock.yaml        锁定依赖版本
```
