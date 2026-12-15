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

## 实验一：生成令牌

```bash
node structure/01-generate.mjs
```

输出示例：

```text
头部：{"alg":"HS256","typ":"JWT"}
声明：{"sub":"member-a","role":"user","iat":1800000000,"exp":1800000120}
令牌：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJtZW1iZXItYSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAxMjB9.ryAE1Ixs0CwxD-KLyraGDZtSGusubW0y3L3FtRdpJnE
```

输出中的令牌由三段组成，依次是**头部**、**载荷**和**认证码**，用两个点号连接。头部描述算法与令牌类型，载荷保存主体、角色和时间等声明；字段含义见 [claims 与校验](/jwt/claims.html)。

## 实验二：解码样例令牌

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

前两段可以直接解码成 JSON，无需密钥。第三段解码后是 32 字节认证码，不是声明 JSON。能解码只表示内容可读，不能证明来源可信。

## 实验三：不同密钥的验签结果

```bash
node structure/03-verify.mjs
```

输出示例：

```text
签发密钥：密钥 A
使用密钥 A 验签：通过
使用密钥 B 验签：失败
```

两次验证使用同一枚令牌。密钥 A 用于生成认证码，使用它验签通过；换成不同的密钥 B 后，认证码不匹配，验签失败。

## 实验四：修改声明后验签

```bash
node structure/04-tamper.mjs
```

输出示例：

```text
原载荷：{"sub":"member-a","role":"user"}
修改后载荷：{"sub":"member-a","role":"admin"}
认证码：保持不变
原令牌验签：通过
修改后令牌验签：失败
```

载荷中的角色可以从 `user` 改成 `admin`，修改后的内容仍能读取。但原认证码是根据修改前的内容计算的，与新载荷不匹配，因此验签失败。没有签发使用的秘密密钥，就无法为修改后的载荷生成匹配的认证码。

## 实验五：JSON 格式化影响验签

```bash
node structure/05-whitespace.mjs
```

输出示例：

```text
原始 JSON：{"sub":"member-a","role":"user"}
增加空白后：
{
  "sub": "member-a",
  "role": "user"
}
认证码：保持不变
原令牌验签：通过
增加空白后验签：失败
```

格式化增加了缩进和换行，字段和值保持不变，但载荷的编码文本已经改变。保留原认证码时，格式化后的令牌验签失败。

## 实验六：JSON 键顺序影响验签

```bash
node structure/06-key-order.mjs
```

输出示例：

```text
原始 JSON：{"sub":"member-a","role":"user"}
调整键顺序后：{"role":"user","sub":"member-a"}
认证码：保持不变
原令牌验签：通过
调整键顺序后验签：失败
```

调整键顺序没有改变字段和值，但改变了载荷的编码文本。验证针对原始编码输入，不会先按键名排序再比较，因此保留原认证码时，调整顺序后的令牌验签失败。

## 实验七：用共享密钥重新签发

```bash
node structure/07-shared-secret.mjs
```

输出示例：

```text
原令牌角色：user
重新签发的令牌角色：admin
签发密钥：同一把共享秘密密钥
原令牌验签：通过
重新签发的令牌验签：通过
```

修改角色后，使用同一把共享秘密密钥生成了新的认证码，因此新令牌仍能通过验签。持有这把密钥的一方既能验证，也能签发。

## 实验八：私钥签发与公钥验签

```bash
node structure/08-key-pair.mjs
```

输出示例：

```text
使用私钥签发：成功
使用公钥验签：通过
尝试使用公钥签发：失败
```

RS256 签发需要私钥，验签使用与它配对的公钥。签发时传入公钥，协议库识别出密钥类型不符合要求，因此报错；公钥不能代替私钥生成签名。公私钥的用途与密钥轮换见 [验签公钥与密钥轮换](/jwt/verification-keys.html)。

## 实验九：拒绝无法解析的格式

```bash
node structure/09-format.mjs
```

输出示例：

```text
段数不是 3（JWS）或 5（JWE）：拒绝解析
头部不是有效的 Base64URL 编码：拒绝解析
头部不是有效的 JSON：拒绝解析
头部 JSON 不是对象：拒绝解析
声明不是有效的 JSON：拒绝解析
声明 JSON 不是对象：拒绝解析
```

紧凑序列化的 JWS 由 3 段组成，JWE 由 5 段组成；本实验使用 JWS，JWE 段数用于说明另一种合法的紧凑结构。令牌需要先具备可解析的结构，验证方才能继续验签和检查声明。头部或声明的编码、JSON 内容不符合结构要求时，令牌会在解析阶段被拒绝。
