---
title: 认识 JWT
kind: note
order: 1
description: 三段式签名 JWT 的编码、原始签名输入与 HS256 的 32 字节认证码
tags: [jwt, jws, jwe, base64url, hmac]
updated: 2026-11-29
---

# 认识 JWT

JWT 用一组声明表达信息。在常见的三段式签名 JWT 中，任何持有者都能读出声明，验签则要求头部、载荷的原始编码与签名相匹配。

## JWT 声明

JWT 的全称是 JSON Web Token。声明（claim）是签发方提供的一项信息，由名称和值组成，例如主体是谁、由谁签发、何时过期。一组声明组成声明集合，采用 JSON 表达（[RFC 7519 §2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)）。

JWT 定义了部分声明名称及其含义，也允许业务添加自己的声明。它不规定用户怎样登录、令牌怎样传递，或一次请求需要哪些权限。

常见的三段式 JWT 采用 JWS 紧凑格式。JWS 用数字签名或消息认证码保护内容的完整性，持有者可以直接读出声明。需要隐藏声明时，JWT 也可以采用加密形式 JWE（[RFC 7519 §3](https://www.rfc-editor.org/rfc/rfc7519.html#section-3)）。

## 三段结构

```text
header.payload.signature
```

| 段 | 内容 | 常见字段 |
| --- | --- | --- |
| header | 头部，描述算法、密钥标识等保护参数 | `alg`、`typ`、`kid` |
| payload | 载荷，保存声明集合 | `sub`、`exp`、`iat`、`aud`、`iss`、`jti` |
| signature | 签名或消息认证码 | — |

头部的 `alg` 表示所用的算法。载荷中的 `sub` 标识声明所描述的主体，`exp` 表示令牌的过期时间。这些字段在验证时的用法见[签发与验证](/jwt/verification.html)和[声明校验](/jwt/claims.html)。

三段采用 Base64url 编码，把字节转换为适合在 URL 等文本载体中使用的字符序列。与 Base64 相比，JWT 使用的 Base64url 编码将 `+`、`/` 分别替换为 `-`、`_`，并省略末尾的 `=` 填充（[RFC 7515 §2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)）。

## 签名输入

带签名或消息认证的三段形式，签名输入是前两段的编码结果，中间的点号也属于输入（[RFC 7515 §5.1](https://www.rfc-editor.org/rfc/rfc7515.html#section-5.1)）：

```text
base64url(header).base64url(payload)
```

以下 JSON 的字段和值相同：

```text
{"sub":"member-a","role":"user"}
{ "sub": "member-a", "role": "user" }
{"role":"user","sub":"member-a"}
```

第二行增加了空格，第三行调换了键的顺序。字段和值不变，但 JSON 文本的 UTF-8 字节改变，Base64url 载荷段也随之改变。把任一新载荷段放回令牌，原认证码就与新的签名输入不匹配。

## HS256 认证码

HS256 用共享秘密密钥和签名输入计算 HMAC-SHA256，取其完整的 256 位输出作为认证码。每字节 8 位，256 位就是 32 字节。第三段保存这 32 字节的 Base64url 编码（[RFC 7518 §3.2](https://www.rfc-editor.org/rfc/rfc7518.html#section-3.2)）。验证方用同一把密钥和令牌的签名输入重新计算认证码，再与第三段解码得到的认证码比较。

## 验证与授权

| 动作 | 回答的问题 |
| --- | --- |
| 解码 | 令牌中写了什么 |
| 验证签名或认证码 | 内容是否受到可信密钥的保护 |
| 校验声明 | 时间、签发方、接收方等信息是否满足使用约定 |
| 业务授权 | 这次请求是否允许执行 |

解码不会证明声明可信。验签通过也不保证令牌没有过期、适用于当前服务，或请求者拥有所需权限。验证方需要先确定可信密钥和允许的算法，再检查声明与业务条件。

## 配套实验

[认识 JWT 配套实验](/jwt/lab/structure.html)中的实验二可以观察 HS256 认证码解码后的字节数。实验五只改 JSON 排版，实验六只换键的顺序，两项都保留原认证码以对照验签结果。

## 常见误区

- JWT 总是三段：三段是常见 JWS 紧凑形式，JWT 也能采用 JWE 加密形式。
- 编码后别人看不到声明：Base64url 是编码，常见签名形式的声明可以直接读取。
- 验签通过就可以访问：声明约束和业务权限还需要分别检查。
- JWT 自动管理登录与退出：这些行为需要应用或上层协议另行规定。

## 自测

<details>
<summary>1. 为什么不能把 JWT 直接等同于三段字符串？</summary>

JWT 表达一组声明，可以采用 JWS 或 JWE 形式。三段描述的是常见 JWS 紧凑形式。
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
