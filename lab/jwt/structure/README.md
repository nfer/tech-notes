---
title: 认识 JWT
kind: lab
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

把输出的令牌按点号分开，前两段分别编码了上面的头部和声明，第三段编码了 HS256 认证码。脚本每次生成新的密钥，因此头部和载荷相同，第三段会随运行改变。声明含义见[声明校验](/jwt/claims.html)。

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

脚本自带一枚固定样例，可以单独运行。前两段解码后是 JSON，第三段解码后是 32 字节的 HS256 认证码。这里只读取字节，没有验签。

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

两枚令牌的头部和认证码相同，载荷中的角色从 `user` 变成了 `admin`。修改后的载荷仍能解码，但签名输入已改变，与保留的原认证码不匹配。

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

重新编码的载荷多了缩进和换行。解码得到的字段和值相同，参与验签的字节却已改变，所以原认证码只对第一枚令牌有效。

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

唯一的变化是两个键的先后顺序。验签使用令牌中的原始编码，键顺序改变后，原认证码与新的签名输入不匹配。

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

公钥与签发用的私钥配对，所以可以验证签名。最后一次调用将公钥用于签发，协议库因密钥类型不符合要求而报错。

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

第一行向 JWS 验证函数提交只有两段的输入。随后三行检查头部能否解码为 JSON 对象。最后两行使用签名有效的样例，载荷分别是残缺的 JSON 和数组，均无法解析为声明集合。
