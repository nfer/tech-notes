# JWT 配套实验

先读 [JWT 鉴权](../../wiki/docs/jwt/index.md)，再执行对应实验。脚本使用 Node.js 内置模块，无第三方依赖。

| 实验 | Wiki 文档 | 操作说明 |
| --- | --- | --- |
| 结构与签名 | [JWT 三段结构](../../wiki/docs/jwt/structure.md) | [实验步骤](structure/README.md) |
| 请求校验与吊销 | [JWT 使用边界](../../wiki/docs/jwt/usage-boundaries.md) | [实验步骤](verification/README.md) |
| 公钥与密钥轮换 | [验签公钥与密钥轮换](../../wiki/docs/jwt/verification-keys.md) | [实验占位](verification-keys/README.md) |

## 运行

在仓库根目录执行：

```bash
node lab/jwt/structure/01-anatomy.mjs
node lab/jwt/verification/test.mjs
node lab/jwt/verification/sessions.mjs
```

后两个脚本会自行启动本地服务并在结束后关闭。手工请求步骤见请求校验实验的 README。

## 目录

```text
lib/                  JWT 签发、解码与校验的共用代码
structure/            三段结构、篡改与算法限制
verification/         HTTP 请求校验与令牌吊销
verification-keys/    公钥与密钥轮换实验占位
```

演示密钥仅用于本地实验；生产系统使用经过维护的密码与协议库。
