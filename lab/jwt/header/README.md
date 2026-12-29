---
title: header 与签名算法
kind: lab
order: 5
description: 观察允许算法、令牌类型及可信密钥选择
---

# header 与签名算法

## 准备工作

使用 Node.js 22 和 pnpm 12.23.0。在仓库根目录执行：

```bash
cd lab/jwt
pnpm install --frozen-lockfile
```

## 实验一：限制允许的算法

```bash
node header/01-algorithm.mjs
```

输出示例：

```text
允许列表：HS256
HS256 令牌：接受
HS512 令牌：算法不在允许列表
HS512 令牌改用 HS512 允许列表：可独立验签通过
算法名称写为 hs256：算法不在允许列表（头部已改使签名失效，验证方先按算法拦截，未到验签）
```

同一枚 HS512 令牌在允许 HS512 的配置下可以验签，在只允许 HS256 的配置下被拒绝。最后一行把头部的算法名改为小写，保留原认证码。验证方在检查允许列表时已经拒绝它。

## 实验二：按用途区分令牌

```bash
node header/02-type.mjs
```

输出示例：

```text
类型 notes+jwt：要求 notes+jwt 时接受，未要求类型时接受
类型 other+jwt：要求 notes+jwt 时拒绝，未要求类型时接受
类型 缺失：要求 notes+jwt 时拒绝，未要求类型时接受
```

两列使用相同的令牌和密钥。要求 `typ` 为 `notes+jwt` 时，其他类型和缺少类型的令牌都会被拒绝；取消类型要求后，三枚令牌的其余检查都通过。

## 实验三：在可信集合中选择密钥

```bash
node header/03-key-id.mjs
```

输出示例：

```text
kid=notes-1：找到可信密钥，验签通过
kid=unknown：无匹配密钥，拒绝
kid=Notes-1：无匹配密钥，拒绝
kid=archive/notes-1：无匹配密钥，拒绝
```

预设集合中的标识为 `notes-1`。验证方按完整字符串查找，大小写变化或增加前缀都不会匹配。只有找到候选密钥的第一行继续验签并通过。

## 实验四：使用预设的公钥来源

```bash
node header/04-key-source.mjs
```

输出示例：

```text
头部附带的地址：https://other.example/keys
模拟加载的地址：https://issuer.example/keys
使用预设来源的公钥：验签通过
```

对照前两行的地址：头部给出 `other.example`，本地模拟加载器实际收到的是验证方预先配置的 `issuer.example` 地址。最后一行用模拟加载器返回的公钥验签。脚本不访问这两个域名。
