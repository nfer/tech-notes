---
title: header 与签名算法
kind: extension
order: 4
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

验证方预先采用 HS256。HS512 令牌换成 HS512 允许列表后能独立验签通过，放进 HS256 允许列表则被拒绝，算法须符合当前用途的配置。算法名称区分大小写：最后一行的头部算法改成了小写 hs256，头部变化使签名覆盖的内容随之改变，签名本身已失效；但验证方先按允许列表查算法，于是报「算法不在允许列表」，没有走到验签。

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

所有样例满足其余验证条件。设置用途类型后，只有声明了对应类型的令牌会被接受。

## 实验三：在可信集合中选择密钥

```bash
node header/03-key-id.mjs
```

输出示例：

```text
kid=notes-1：找到可信密钥，验签通过
kid=missing：无匹配密钥，拒绝
kid=Notes-1：无匹配密钥，拒绝
kid=archive/notes-1：无匹配密钥，拒绝
```

密钥标识用于在事先配置的集合中做精确查找。集合没有对应候选时，验证方拒绝该令牌。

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

加载函数由实验本地模拟。验证方从自己的配置取地址，并从该来源提供的集合中选择公钥。
