---
title: 认识 JWT
kind: note
order: 1
description: JWT 表达声明，JWS 与 JWE 提供内容保护，应用规定令牌的业务用途
tags: [jwt, jws, jwe, base64url, hmac]
lesson: L1
updated: 2026-11-29
---

# 认识 JWT

JWT 是表达一组声明的令牌格式；声明怎样受到保护、令牌怎样用于登录和权限判断，分别由内容保护机制与应用规则决定。

## JWT 表达什么

JWT 的全称是 JSON Web Token。声明（claim）是签发方提供的一项信息，由名称和值组成，例如主体是谁、由谁签发、何时过期。一组声明组成声明集合，采用 JSON 表达（[RFC 7519 §2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)）。

JWT 定义了部分声明名称及其含义，也允许业务添加自己的声明。它不规定用户怎样登录、令牌怎样传递，或一次请求需要哪些权限。

## JWT、JWS 与 JWE 的分工

| 格式 | 作用 | 来源 |
| --- | --- | --- |
| JWT | 表达一组声明及其约定含义 | [RFC 7519 §3](https://www.rfc-editor.org/rfc/rfc7519.html#section-3) |
| JWS | 通过数字签名或消息认证保护数据的完整性，不隐藏内容 | [RFC 7515 §1](https://www.rfc-editor.org/rfc/rfc7515.html#section-1) |
| JWE | 加密数据并保护其完整性，读取内容需要相应的解密密钥 | [RFC 7516 §1](https://www.rfc-editor.org/rfc/rfc7516.html#section-1) |

JWS 通过数字签名或消息认证保护内容的完整性，也就是让验证方能够发现内容是否被修改。采用数字签名时，签发方用私钥生成签名，验证方用公钥验证；采用消息认证时，生成方和验证方使用同一把秘密密钥，分别生成和校验认证码。

JWT 的声明可以采用 JWS 或 JWE 形式（[RFC 7519 §3](https://www.rfc-editor.org/rfc/rfc7519.html#section-3)）。常见的三段式 JWT 使用 JWS 紧凑形式，也就是把编码后的三部分用点号连接；JWE 的紧凑形式是五段（[RFC 7515 §3.1](https://www.rfc-editor.org/rfc/rfc7515.html#section-3.1)、[RFC 7516 §3.1](https://www.rfc-editor.org/rfc/rfc7516.html#section-3.1)）。三段是常见的表达形式，不是所有 JWT 的统一结构。

JWE 提供内容加密，JWS 提供签名或消息认证保护。是否需要隐藏声明，要根据使用场景决定，不能仅凭令牌被称为 JWT 就判断它是否加密。

## 常见签名形式的三段

```text
header.payload.signature
```

| 段 | 内容 | 常见字段 |
| --- | --- | --- |
| header | 头部，描述算法、密钥标识等保护参数 | `alg`、`typ`、`kid` |
| payload | 载荷，在 JWT 中承载声明集合 | `sub`、`exp`、`iat`、`aud`、`iss`、`jti` |
| signature | 签名或消息认证的结果，统一称为签名段 | — |

这些字段分别描述保护方式和声明信息，不是登录接口或权限系统的实现。字段的解释与校验边界见 [header 与签名算法](/jwt/header.html) 和 [claims 与校验](/jwt/claims.html)。

三段采用 Base64url 编码，把字节转换为适合在 URL 等文本载体中使用的字符序列。与 Base64 相比，JWT 使用的 Base64url 编码将 `+`、`/` 分别替换为 `-`、`_`，并省略末尾的 `=` 填充（[RFC 7515 §2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)）。

编码不提供加密。持有常见签名形式 JWT 的人可以解码头部和载荷，读取其中的信息；签名不会使这些信息变成秘密。

## 签名保护哪些内容

带签名或消息认证的三段形式，签名输入是前两段的编码结果，中间的点号也属于输入（[RFC 7515 §5.1](https://www.rfc-editor.org/rfc/rfc7515.html#section-5.1)）：

```text
base64url(header).base64url(payload)
```

验证方检查的是这份编码后的内容，不是重新排版后的 JSON。即使声明含义相同，空白或排版变化也可能改变编码结果；修改前两段后复用原签名，无法据此通过验证。

签名段本身不在签名输入中，它保存用于比较或验证的结果。

HS256 是采用 HMAC-SHA256 的消息认证算法。生成方和验证方使用同一把秘密密钥，对签名输入计算认证码。认证码固定为 256 位，即 32 字节，编码后放在第三段（[RFC 7518 §3.2](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.2)）。

验证方使用同一把密钥重新计算认证码并比较结果。因此，持有这把密钥的一方既能验证，也能生成认证码。验证通过证明内容受到该密钥的保护，不能据此区分多个持有同一密钥的签发方。

非对称签名中，持有公钥只能验证，生成签名需要私钥。密钥来源与轮换见 [验签公钥与密钥轮换](/jwt/verification-keys.html)。

## 格式与验证不替代业务规则

| 动作 | 回答的问题 |
| --- | --- |
| 解码 | 令牌中写了什么 |
| 验证签名或认证码 | 内容是否受到可信密钥的保护 |
| 校验声明 | 时间、签发方、接收方等信息是否满足使用约定 |
| 业务授权 | 这次请求是否允许执行 |

解码不会证明声明可信。验签通过也不保证令牌没有过期、适用于当前服务，或请求者拥有所需权限。验证方需要先确定可信密钥和允许的算法，再检查声明与业务条件。

应用可以在完成用户认证后签发 JWT，并在后续请求中接收和验证它。用户认证方式、凭证传递方式、权限判断和退出策略仍由应用或上层协议规定，不能从三段结构推断这些行为。

## 配套实验

实验安排见 [认识 JWT 配套实验](/jwt/lab/structure.html)。

操作说明位于 `lab/jwt/structure/README.md`。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
node structure/01-generate.mjs
```

## 常见误区

- JWT 总是三段：三段是常见 JWS 紧凑形式，JWE 紧凑形式是五段。
- 编码后别人看不到声明：Base64url 是编码，常见签名形式的声明可以直接读取。
- 验签通过就可以访问：声明约束和业务权限还需要分别检查。
- JWT 自动管理登录与退出：这些行为需要应用或上层协议另行规定。

## 自测

<details>
<summary>1. 为什么不能把 JWT 直接等同于三段字符串？</summary>

JWT 表达一组声明，可以采用 JWS 或 JWE 形式。常见 JWS 紧凑形式是三段，JWE 紧凑形式是五段。
</details>

<details>
<summary>2. 为什么 HS256 的第三段解码后是 32 字节？</summary>

HS256 使用 HMAC-SHA256，认证码输出固定为 256 位，即 32 字节。第三段是这些字节的 Base64url 编码。
</details>

<details>
<summary>3. 解码后重新排版 JSON，再复用原签名，可以吗？</summary>

不能依靠内容含义相同来复用签名。签名输入是原来的编码字符串，重新排版可能改变这些字节，需要重新生成签名或认证码。
</details>

<details>
<summary>4. 签名有效，是否代表持有者可以执行管理员操作？</summary>

不代表。验证方仍需检查声明是否满足使用约定，再按业务规则判断请求权限。签名有效和允许执行操作是不同判断。
</details>
