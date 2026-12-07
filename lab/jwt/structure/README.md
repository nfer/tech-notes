---
title: 认识 JWT
kind: extension
order: 1
pageClass: jwt-structure-lab
description: 从生成令牌开始，逐步解码、验签和篡改，对照输出示例理解实验结果
---

# 认识 JWT

## 准备工作

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 实验一：生成一枚令牌

```bash
node structure/01-issue.mjs
```

输出示例：

```text
头部：{"alg":"HS256","typ":"JWT"}
声明：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
令牌：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJtZW1iZXItYSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAxMjB9.ryAE1Ixs0CwxD-KLyraGDZtSGusubW0y3L3FtRdpJnE
```

令牌的三段依次是头部、载荷和认证码，用两个点号连接。头部描述算法与令牌类型，载荷保存主体、角色和时间等声明；字段含义见 [claims 与校验](/jwt/claims.html)。

## 实验二：拆开令牌读取内容

```bash
node structure/02-decode.mjs
```

输出示例：

```text
头部编码：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
载荷编码：eyJzdWIiOiJtZW1iZXItYSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAxMjB9
认证码编码：gnTNPlTy8mr6fs0aYuOVi0coQOEm5JZ8t4-2c0alBuY
解码后头部：{"alg":"HS256","typ":"JWT"}
解码后声明：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
认证码字节数：32
```

本实验使用脚本内置的样例令牌，不读取实验一的运行结果。前两段可以直接解码成 JSON，无需密钥。第三段解码后是 32 字节认证码，不是声明 JSON。能解码只表示内容可读，不能证明来源可信。

## 实验三：对原令牌验签

```bash
node structure/03-verify.mjs
```

输出示例：

```text
正确密钥验签：通过
错误密钥验签：失败
```

两次验签使用同一枚令牌，只改变验证使用的密钥。正确密钥可以核验认证码，错误密钥不能得到匹配结果。“错误密钥验签：失败”是预期结果。验签通过不代表已检查有效期或业务权限，完整条件见 [签发与验证](/jwt/verification.html)。

## 实验四：修改角色，再次验签

```bash
node structure/04-tamper.mjs
```

输出示例：

```text
原角色：user
修改后角色：admin
原认证码：保留
解码：成功
原令牌验签：通过
修改后令牌验签：失败
```

修改后的令牌仍能解码，但载荷已经改变，原认证码与新内容不再匹配，因此验签失败。能修改声明，不等于能生成匹配的认证码。

## 实验五：只改变 JSON 排版

```bash
node structure/05-reformat.mjs
```

输出示例：

```text
原始 JSON：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
增加空白后：
{
  "sub": "member-a",
  "role": "user",
  "iat": 1800000000,
  "exp": 1800000120
}
调整键顺序后：{"exp":1800000120,"iat":1800000000,"role":"user","sub":"member-a"}
增加空白后验签：失败
调整键顺序后验签：失败
```

增加空白和调整键顺序没有改变字段和值，但改变了载荷的编码字节。认证码针对原始编码输入计算，因此保留原认证码时，两种修改都使验签失败。

## 实验六：比较两种密钥的能力

```bash
node structure/06-keys.mjs
```

输出示例：

```text
共享密钥重新签发的主体：other-holder-subject
共享密钥重新签发后验签：通过
私钥签发、公钥验签：通过
仅用公钥签发：失败
```

共享秘密密钥的持有者既能生成认证码，也能验证。主体改变后仍能通过验签，因为这里重新生成了认证码；实验四保留的是原认证码。数字签名由私钥生成、公钥验证；仅用公钥签发失败，说明公钥不具备签发能力。公钥来源仍需确认，见 [验签公钥与密钥轮换](/jwt/verification-keys.html)。
