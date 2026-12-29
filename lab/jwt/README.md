# JWT 配套实验

先读 [JWT](../../wiki/docs/jwt/index.md)，再从 [配套实验](../../wiki/docs/jwt/lab/index.md) 进入对应操作。

| 实验 | Wiki 文档 | 操作说明 |
| --- | --- | --- |
| 认识 JWT | [认识 JWT](../../wiki/docs/jwt/structure.md) | [实验步骤](structure/README.md) |
| 签发与验证 | [签发与验证](../../wiki/docs/jwt/verification.md) | [实验步骤](verification/README.md) |
| claims 与校验 | [声明校验](../../wiki/docs/jwt/claims.md) | [实验步骤](claims/README.md) |
| 使用边界 | [使用边界](../../wiki/docs/jwt/usage-boundaries.md) | [实验步骤](usage-boundaries/README.md) |
| header 与签名算法 | [按协议检查头部参数](../../wiki/docs/jwt/header.md) | [实验步骤](header/README.md) |
| JWE 紧凑格式的五段 | [JWE 紧凑格式的五段](../../wiki/docs/jwt/jwe.md) | [实验步骤](jwe/README.md) |
| 验签公钥与密钥轮换 | [验签公钥的缓存与轮换](../../wiki/docs/jwt/verification-keys.md) | [实验步骤](verification-keys/README.md) |

## 运行

使用 Node.js 22 和 pnpm 12.23.0，在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

各组的运行命令见上表。依赖由当前目录的锁文件确定。
