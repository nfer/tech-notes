# 认识 JWT 配套实验

先读 [认识 JWT](../../../wiki/docs/jwt/structure.md)，再按场景写下预测、运行代码并对照实际结果。

## 准备与运行

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
pnpm run observe -- structure
```

脚本依次执行 13 个场景，打印操作、验证约定、实际观察和断言结果。每次运行生成独立的实验密钥，使用固定的时间声明，不启动服务或访问外部平台。

## 场景操作与预期观察

| 场景 | 操作 | 预期观察 |
| --- | --- | --- |
| `decode` | 解码令牌，不提供密钥 | 三段编码、头部与声明可读；内容保护标为未检查 |
| `authentication-code` | 手写计算 HS256 认证码，再由协议库核验 | 签名输入为前两段编码与点号；认证码为 32 字节，内容保护通过 |
| `correct-key` | 使用正确秘密密钥核验 | 内容保护通过 |
| `wrong-key` | 只改变验证密钥的一个字节 | 内容保护失败 |
| `tamper-header` | 改变头部类型，保留原认证码 | 内容保护失败 |
| `tamper-role` | 改变角色，保留原认证码 | 声明可读，内容保护失败 |
| `tamper-exp` | 延长过期时刻，保留原认证码 | 声明可读，内容保护失败 |
| `tamper-signature` | 翻转认证码的一个字节 | 内容保护失败 |
| `reformat-whitespace` | 只改变声明 JSON 的空白，保留原认证码 | 声明相等，编码不同，内容保护失败 |
| `reformat-key-order` | 只改变声明 JSON 的键顺序，保留原认证码 | 声明相等，编码不同，内容保护失败 |
| `shared-secret-holder` | 另一持有者用同一秘密密钥为不同主体生成令牌 | 新声明可读，内容保护通过 |
| `rsa-private-sign` | 用私钥签发，再用公钥验证 | 内容保护通过 |
| `rsa-public-sign` | 仅用公钥尝试签发 | 签发被拒绝，没有生成签名 |

所有场景的令牌接受和操作授权均标为未检查。内容保护失败的对照场景应显示“断言：通过”；实际结果不符合预期断言时，脚本以非零退出码结束。

## 自动验证

在 `lab/jwt/` 执行：

```bash
# 单独验证认识 JWT：15 项测试
node --test structure/scenarios.test.mjs

# 验证已实现的实验与原有请求检查：15 项测试 + 15 项请求检查
pnpm test

# 输出同一组场景的 JSON 结果
pnpm run observe -- structure --json
```

## 文件与样例调整

| 文件 | 用途 |
| --- | --- |
| `scenarios.mjs` | 场景操作与观察入口使用的结果断言 |
| `scenarios.test.mjs` | 独立的行为预期、认证码与数字签名核验 |
| `fixtures.mjs` | 测试专用的主体、角色、时间和密钥样例 |
| `../observe.mjs` | 观察命令入口 |

调整主体或角色时，向 `runStructureScenarios` 传入新的 `claims`；调整秘密密钥时传入至少 32 字节的 `secret`。时间声明由样例显式提供，过期时刻仅用于观察篡改，不执行时间有效性检查。

已有 `01-anatomy.mjs` 与 `02-tamper.mjs` 的解码、正确与错误密钥、角色及过期时刻篡改预期已覆盖到新场景；两个旧脚本仍可直接执行。`03-alg-none.mjs` 和 `04-claims.mjs` 保留原入口，其算法限制及声明校验分别见 [header 与签名算法](../../../wiki/docs/jwt/header.md) 和 [claims 与校验](../../../wiki/docs/jwt/claims.md)。
