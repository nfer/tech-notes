---
title: 声明校验
kind: note
order: 3
description: 验签后核对签发方、主体、接收方与有效时间
tags: [jwt, claims, rfc7519]
---

# 声明校验

验签通过后，服务仍需核对声明是否满足用途要求。

## 签发方、主体与接收方

| 声明 | 含义 | 服务要核对什么 |
| --- | --- | --- |
| `iss` | 签发方 | 名称属于受信任的签发方，且验签密钥与它对应 |
| `sub` | 主体 | 在该签发方的范围内识别用户或应用 |
| `aud` | 接收方 | 单个接收方或接收方列表中包含当前服务的完整标识 |

不同签发方可能使用相同的主体标识，因此服务需要结合 `iss` 解释 `sub`。`aud` 可以是字符串或字符串数组，匹配时区分大小写（[RFC 7519 §4.1.2](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.2)、[RFC 7519 §4.1.3](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.3)、[RFC 8725 §3.8](https://www.rfc-editor.org/rfc/rfc8725.html#section-3.8)）。

## 有效时间

`iat` 记录签发时刻，`nbf` 表示最早的生效时刻，`exp` 表示过期时刻。三者都使用 JSON 数字，以秒为单位。毫秒时间戳也能通过数字类型检查，但直接填进 `exp` 会把过期时间推到遥远的将来（[RFC 7519 §2](https://www.rfc-editor.org/rfc/rfc7519.html#section-2)）。

忽略时钟容差时，时间窗口为 `nbf ≤ 当前时间 < exp`。例如，令牌在 10:00 生效、10:05 过期，10:00 整满足生效条件，10:05 整已经过期。只有 `iat` 时，无法由签发时刻推断过期时刻（[RFC 7519 §4.1.4](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.4)、[RFC 7519 §4.1.5](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.5)、[RFC 7519 §4.1.6](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.6)）。

时间值允许小数秒。排查临界时刻的结果时，要看验证方时钟的精度，以及它是否为时钟偏差设置了容差。

## 必填声明

注册声明有约定的名称和含义。用途决定哪些声明必填。服务要求过期时刻时，缺少 `exp` 就应拒绝，即使签名有效。用途也可以要求根据 `iat` 限制令牌年龄（[RFC 7519 §4.1](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1)）。

`jti` 标识一枚令牌。服务可以用它查询吊销名单或已使用记录；如果服务没有记录并检查这些状态，同一枚令牌可以被重复提交。角色等自定义声明的含义由应用约定，相关业务判断见[使用边界](/jwt/usage-boundaries.html)（[RFC 7519 §4.1.7](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.7)）。

## 配套实验

[claims 与校验配套实验](/jwt/lab/claims.html)。

## 自测

<details>
<summary>1. 用途要求过期时刻，但令牌没有该声明，能否因为标准将它列为可选而接受？</summary>

不能。基础规范中的可选不取消用途要求，缺少必填声明应拒绝令牌。
</details>

<details>
<summary>2. 不考虑容差时，当前时间同时等于生效时刻与过期时刻，两个检查分别是什么结果？</summary>

生效时间检查通过，过期时间检查失败。任一必要检查失败，令牌就不能通过整体验证。
</details>

<details>
<summary>3. 两个签发方都签发了同名主体，能否将两枚令牌视为同一个用户？</summary>

不能仅凭主体名称判断。主体可以只在签发方范围内唯一，应用需要核验签发方，并按约定解释签发方与主体的组合。
</details>

<details>
<summary>4. 验签之前检查声明格式，是否等于信任了声明？</summary>

不等于。格式检查只是解析输入；验签和所有适用的声明检查仍需完成，才能使用其内容。
</details>

<details>
<summary>5. 同一枚带有 jti 的令牌提交两次，第二次是否必然被拒绝？</summary>

不一定。jti 只提供令牌标识。如果验证方没有记录并检查已使用状态，两次提交都可能通过验证；带有唯一标识不会自动防止重复使用。
</details>
